package com.example.demo.aireview;

import static com.example.demo.aireview.LlmReviewService.*;
import static org.assertj.core.api.Assertions.assertThat;

import com.example.demo.gitanalyzer.GitIngestion;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ReviewV5Tests {
    static final String SHA = ReviewV4Tests.SHA;
    static final String CONDITION = "!visit.getDate().isAfter(LocalDate.now())";
    static final String DATES = "void check(Visit visit) {\n\tif (" + CONDITION + ") reject();\n}";
    static final MetricEvidence METRICS = new MetricEvidence(6,35L,BigDecimal.TEN,BigDecimal.ONE,
            1,10L,new BigDecimal("0.82"),null,null);
    static ReviewBudget budget() {
        return new ReviewBudget(Instant.now().plusSeconds(10),16384,2048,16384,()->false);
    }

    private static SourceExcerpt excerpt(String src) {
        return new SourceExcerpt(SHA, "File.java", 40, 39 + (int)src.lines().count(), src);
    }
    private static VerifiedReviewContext ctx(String source) {
        var ex = excerpt(source);
        var ref = Map.of("E1",new EvidenceReference("E1","SNAPSHOT_METRICS","Metrics",SHA,ex.path()),
                         "E2",new EvidenceReference("E2","SOURCE_EXCERPT","Lines",SHA,ex.path()));
        var draft = new VerifiedReviewContext("review","repo","1","8",SHA,"cfg",null,METRICS,null,
                List.of(ex),ref,null,null,ReviewAnalysis.analyze(ex,METRICS));
        String hash = computeContextHash(draft);
        return ReviewContextBuilder.withConsent(draft,new ConsentReceipt(true,hash,Instant.now()),hash);
    }
    private static ProviderResponse answer(String ref, String input, String expected) {
        String item = ReviewV4Tests.ITEM.replace("qty < 0", ref)
                .replace("qty=-1",input).replace("return 0", expected);
        return new ProviderResponse("{\"riskSummary\":\"Check\",\"findings\":[" + item +
                "],\"limitations\":[\"Test only\"]}","test","stub",100,50);
    }

    private static ProviderResponse predicted(String input, String value, String text) {
        var base = answer("qty < 0", input, text);
        return new ProviderResponse(base.rawJson().replace("\"expected\":", "\"conditionTrue\":" + value + ",\"expected\":"),
                base.providerName(), base.modelName(), base.inputTokens(), base.outputTokens());
    }

    @ParameterizedTest @CsvSource({"qty=-1,true,VERIFIED", "qty=0,false,VERIFIED",
            "qty=0,true,CONTRADICTED", "qty=0,null,UNVERIFIED", "qty=123,false,UNVERIFIED"})
    void observableOutcomeAndBranchPredictionAreIndependent(String input,String flag,ReviewV5.Verdict expected) {
        var context = ctx("if (qty < 0) return 0;");
        String observable = "Returns the specified value";
        var service = new LlmReviewService(Version.V5, (p,b) -> {
            assertThat(p.schemaVersion()).isEqualTo("ai-review-output/v5");
            assertThat(p.systemMessage()).contains("conditionTrue","expected","OUTPUT_SCHEMA")
                    .doesNotContain("THEN", "SKIP", "qty < 0");
            assertThat(p.userMessage()).endsWith(contextJson(context)).doesNotContain("entersThen");
            return predicted(input,flag,observable);
        });
        var success = (Success) service.review(context,budget());
        var report = (ReviewV5)success.output();
        var test = report.findings().getFirst().testCases().getFirst();
        assertThat(test.expected()).isEqualTo(observable);
        assertThat(test.conditionTrue()).isEqualTo("null".equals(flag) ? null : Boolean.valueOf(flag));
        assertThat(report.checks().getFirst().cases().getFirst().verdict()).isEqualTo(expected);
    }

    @Test void rejectsFakeBooleanAndExtraKeysBeforeCheckingTheBranch() {
        for (String value : List.of("1","\"true\"","false,\"verdict\":\"VERIFIED\"")) {
            var service = new LlmReviewService(Version.V5, (p,b) -> predicted("qty=-1",value,"Returns zero"));
            assertThat(service.review(ctx("if (qty < 0) return 0;"),budget()))
                    .isEqualTo(new Failure(ReviewError.INVALID_OUTPUT,false));
        }
    }

    @Test void inspectsOnlyCompleteSyntaxAndPreservesOffsets() {
        var ast = ctx("""
                int price(int qty) {
                    // if (ghost) return 3;
                    while (qty > 0) {
                        if (qty == 1) return 0;
                        qty--;
                    }
                    throw new IllegalArgumentException("if (ghost)");
                }""").analysis();
        assertThat(ast.methods().getFirst().signature()).isEqualTo("int price(int qty)");
        assertThat(ast.conditions()).isOne();
        assertThat(ast.loops()).isOne();
        assertThat(ast.depth()).isEqualTo(2);
        assertThat(ast.returns()).isOne();
        assertThat(ast.throwsCount()).isOne();
        assertThat(ast.branches().getFirst().line()).isEqualTo(43);
        assertThat(ast.branches().getFirst().probes()).extracting(ReviewAnalysis.Probe::entersThen)
                .containsExactly(false, true, false);
        assertThat(ctx("if (x) {").analysis().status()).isEqualTo("INCOMPLETE");
        assertThat(ctx("if (ok && active()) go();").analysis().branches().getFirst().probes())
                .containsExactly(new ReviewAnalysis.Probe("ok=false",false));
        assertThat(ReviewAnalysis.analyze(new SourceExcerpt(SHA,"x.py",1,1,"if x:"),null).status())
                .isEqualTo("UNSUPPORTED");
    }

    @Test void shortCircuitNullGuardWithNegatedDateMatchesRealVisitController() {
        String guard = "visit.getDate() != null && " + CONDITION;
        var c = ctx(DATES.replace(CONDITION, guard));
        assertThat(c.analysis().branches().getFirst().probes()).containsExactly(
            new ReviewAnalysis.Probe("visit.getDate()=null",false),
            new ReviewAnalysis.Probe("visit.getDate()=YESTERDAY",true),
            new ReviewAnalysis.Probe("visit.getDate()=TODAY",true),
            new ReviewAnalysis.Probe("visit.getDate()=TOMORROW",false));
        var service = new LlmReviewService(Version.V5, (p,b) -> answer(guard,"visit.getDate()=TODAY","SKIP"));
        var report = (ReviewV5)((Success)service.review(c,budget())).output();
        assertThat(report.checks().getFirst().verdict()).isEqualTo(ReviewV5.Verdict.CONTRADICTED);
        assertThat(ctx(DATES.replace(CONDITION, "other != null && " + CONDITION))
                .analysis().branches().getFirst().probes()).containsExactly(new ReviewAnalysis.Probe("other=null",false));
        assertThat(ctx("if (x || y) action();").analysis().branches().getFirst().probes())
                .containsExactly(new ReviewAnalysis.Probe("x=true",true));
    }

    @ParameterizedTest @CsvSource({"'if (qty < 0)'", "'if (qty < 0) {'", "'qty < 0'"})
    void acceptsOnlyEquivalentConditionWrappersAndQuotesTheFirstAction(String ref) {
        var c = ctx("if (qty < 0) {\n  reject();\n  after();\n} else {\n  accept();\n}");
        var b = c.analysis().branches().getFirst();
        assertThat(b.matches("!(qty < 0)")).isFalse();
        assertThat(b.matches("if (qty < 0) reject()")).isFalse();
        assertThat(b.onFalse()).isEqualTo(new ReviewAnalysis.Step(44,"accept();"));
        assertThat(contextJson(c)).doesNotContain("onTrue", "onFalse", "entersThen");
        var service = new LlmReviewService(Version.V5, (p,budget) -> answer(ref,"qty=-1","THEN"));
        var report = (ReviewV5)((Success) service.review(c,budget())).output();
        var check = report.checks().getFirst().cases().getFirst();
        assertThat(check.verdict()).isEqualTo(ReviewV5.Verdict.VERIFIED);
        assertThat(check.explanation()).contains("41", "reject();").doesNotContain("after();");
    }

    @Test void hashBindsTheExactEnrichedPromptWithoutProvidingAnswers() {
        var c = ctx(DATES);
        assertThat(contextJson(c)).contains("visit.getDate()=TODAY","HOTSPOT","analysis")
                .doesNotContain("entersThen", "THEN", "SKIP");
        var invalid = ReviewContextBuilder.withConsent(c, c.consent(), "other");
        var service = new LlmReviewService(Version.V5, (p,b) -> {throw new AssertionError("consent required");});
        assertThat(service.review(invalid,budget())).isEqualTo(new Failure(ReviewError.CONSENT_REQUIRED,false));
        assertThat(new LlmReviewService(Version.V4,(p,b) -> {throw new AssertionError();}).review(c,budget()))
                .isEqualTo(new Failure(ReviewError.CONSENT_REQUIRED,false));
    }

    @Test void gitDoesNotInferTrendsOrContributorsFromOneCommit() {
        var one = new MetricEvidence(1,null,null,null,null,null,BigDecimal.ONE,null,null);
        var many = new MetricEvidence(7,null,null,null,null,null,null,null,null);
        assertThat(ReviewAnalysis.analyze(excerpt(DATES),one).git().mode()).isEqualTo("LIMITED");
        assertThat(ReviewAnalysis.analyze(excerpt(DATES),null).git().mode()).isEqualTo("UNKNOWN");
        assertThat(ReviewAnalysis.analyze(excerpt(DATES),many).git().mode()).isEqualTo("HISTORY");
        assertThat(ctx(DATES).analysis().git().mode()).isEqualTo("HOTSPOT");
    }

    @ParameterizedTest @CsvSource({
            "YESTERDAY,THEN,VERIFIED", "TODAY,SKIP,CONTRADICTED", "TODAY,THEN,VERIFIED",
            "TOMORROW,SKIP,VERIFIED", "TODAY,accepted,UNVERIFIED", "OTHER,THEN,UNVERIFIED"})
    void checksOnlyAnExactBranchAssumption(String day,String expected,ReviewV5.Verdict verdict) {
        var service = new LlmReviewService(Version.V5, (p,b) -> {
            assertThat(p.promptVersion()).isEqualTo("ai-review/v5");
            assertThat(p.userMessage()).endsWith(contextJson(ctx(DATES))).doesNotContain("entersThen");
            return answer(CONDITION,"visit.getDate()="+day,expected);
        });
        var res = (Success)service.review(ctx(DATES),budget());
        var report = (ReviewV5)res.output();
        assertThat(report.findings().getFirst().startLine()).isEqualTo(41);
        assertThat(report.checks().getFirst().verdict()).isEqualTo(verdict);
        assertThat(res.metadata().findingCount()).isOne();
    }

    @ParameterizedTest @CsvSource({"x != null,x=null,false","!result.hasErrors(),result.hasErrors()=false,true",
            "qty <= 0,qty=0,true","qty > 1,qty=1,false","x == null,x=NON_NULL,false"})
    void boundaries(String expr,String input,boolean expected) {
        var ast = ctx("if (" + expr + ") run();").analysis();
        assertThat(ast.branches().getFirst().probes()).contains(new ReviewAnalysis.Probe(input,expected));
    }

    @Test void retriesTransientFailureOnceAndChargesBothCallsToQuota() {
        var calls = new AtomicInteger();
        var service = new LlmReviewService(Version.V5, (p,b) -> {
            if (calls.incrementAndGet()==1) throw new GitIngestion.ExtractionException("PROVIDER_HTTP_503");
            return answer(CONDITION,"visit.getDate()=TODAY","THEN");
        },1,2);
        var success = (Success)service.review(ctx(DATES),budget());
        assertThat(success.metadata().providerAttempts()).isEqualTo(2);
        assertThat(service.review(ctx(DATES),budget())).isEqualTo(new Failure(ReviewError.RATE_LIMITED,true));
        assertThat(calls.get()).isEqualTo(2);
    }

    @ParameterizedTest @CsvSource({"PROVIDER_HTTP_429,PROVIDER_RATE_LIMITED", "PROVIDER_HTTP_401,PROVIDER_CONFIGURATION",
            "PROVIDER_RETRY_LATER,PROVIDER_UNAVAILABLE", "CANCELLED,CANCELLED", "DEADLINE_EXCEEDED,DEADLINE_EXCEEDED",
            "PROVIDER_INVALID_ENVELOPE,INVALID_OUTPUT"})
    void preservesPermanentErrorsWithoutRetry(String message,ReviewError error) {
        var calls = new AtomicInteger();
        var service = new LlmReviewService(Version.V5, (p,b) -> {
            calls.incrementAndGet();
            throw new GitIngestion.ExtractionException(message);
        });
        assertThat(((Failure)service.review(ctx(DATES),budget())).code()).isEqualTo(error);
        assertThat(calls.get()).isOne();
    }

    @Test void doesNotRetryWhenOnlyOneRequestIsPermitted() {
        var service = new LlmReviewService(Version.V5, (p,b) -> {
            throw new GitIngestion.ExtractionException("PROVIDER_HTTP_502");
        },1,1);
        assertThat(service.review(ctx(DATES),budget())).isEqualTo(new Failure(ReviewError.PROVIDER_UNAVAILABLE,true));
    }
}
