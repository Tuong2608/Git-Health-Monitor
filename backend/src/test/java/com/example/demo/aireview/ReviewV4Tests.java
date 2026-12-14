package com.example.demo.aireview;

import static com.example.demo.aireview.LlmReviewService.*;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ReviewV4Tests {
    static final String SHA = "1".repeat(40);
    static final String SOURCE = """
            int price(int qty) {
                // input.trim() is not code
                String msg = "notReal()";
                if (qty < 0) return 0;
                if (qty == 1) return 0;
                return qty * 2;
            }""";
    static final String ITEM = """
            {"title":"Test quantity","category":"VALIDATION","priority":"MEDIUM","confidence":"HIGH",
             "codeReference":"qty < 0","observation":"Negative quantity returns zero",
             "potentialImpact":"Invalid input may go unnoticed","recommendation":"Check the branch at -1",
             "testCases":[{"input":"qty=-1","expected":"return 0"}],"evidenceIds":["E2"]}
            """.strip();

    private VerifiedReviewContext ctx() {
        var ref = Map.of("E1",new EvidenceReference("E1","SNAPSHOT_METRICS","Metrics",SHA,"Price.java"),
                         "E2",new EvidenceReference("E2","SOURCE_EXCERPT","Lines 98-104",SHA,"Price.java"));
        var metrics = new MetricEvidence(1,5L,BigDecimal.valueOf(3),BigDecimal.valueOf(2),
                2,15L,null,BigDecimal.ONE,null);
        var draft = new VerifiedReviewContext("rev","repo","1","7",SHA,"cfg",null,metrics,null,
                List.of(new SourceExcerpt(SHA,"Price.java",98,104,SOURCE)),ref,null,null);
        String hash = computeContextHash(draft);
        return ReviewContextBuilder.withConsent(draft,new ConsentReceipt(true,hash,Instant.now()),hash);
    }

    private ReviewOutcome call(String json) {
        var calls = new AtomicInteger();
        var service = new LlmReviewService(Version.V4, (p,b) -> {
            assertThat(p.systemMessage()).contains("codeReference", "testCases", "OUTPUT_SCHEMA").doesNotContain("int price");
            assertThat(p.userMessage()).contains("int price");
            calls.incrementAndGet();
            return new ProviderResponse(json,"stub","deterministic",100,50);
        });
        var result = service.review(ctx(), new ReviewBudget(Instant.now().plusSeconds(10),16384,2048,16384,()->false));
        assertThat(calls.get()).isOne();
        return result;
    }

    private static String json(String... items) {
        return "{\"riskSummary\":\"Check boundaries\",\"findings\":[" + String.join(",",items)
                + "],\"limitations\":[\"Missing business rules\"]}";
    }

    @Test void resolvesAbsoluteLineAndDeduplicatesWithoutShiftingTheReference() {
        var res = (Success) call(json(ITEM, ITEM, ITEM.replace("qty < 0","qty == 1")));
        assertThat(res.metadata().promptVersion()).isEqualTo("ai-review/v4");
        assertThat(res.metadata().schemaVersion()).isEqualTo("ai-review-output/v4");
        assertThat(res.metadata().findingCount()).isEqualTo(2);
        var report = (ReviewV4) res.output();
        assertThat(report.omittedCount()).isOne();
        assertThat(report.findings()).extracting(ReviewV4.Finding::startLine).containsExactly(101,102);
        assertThat(report.findings().getFirst().testCases()).containsExactly(new ReviewV4.TestCase("qty=-1","return 0"));
    }

    @Test void keepsV4ContractAndPromptIsolated() {
        var prompt = ReviewV4.prompt("{}");
        assertThat(prompt.systemMessage()).doesNotContain("conditionTrue");
        assertThat(prompt.promptHash()).isEqualTo("2d6ef253f07bf1642d2a5bfc812d676eafdcc35029dae5890a4d8bc8daa9dd5b");
        assertThat(call(json(ITEM.replace("\"expected\":","\"conditionTrue\":true,\"expected\":"))))
                .isEqualTo(new Failure(ReviewError.INVALID_OUTPUT,false));
    }

    @Test void noIssuesIsValidAndDistinctFromSuppressedFindings() {
        var report = (ReviewV4)((Success)call(json())).output();
        assertThat(report.findings()).isEmpty();
        assertThat(report.omittedCount()).isZero();
    }

    @ParameterizedTest @ValueSource(strings={"foreignCall()", "input.trim()", "notReal()", "return 0;", "ty < 0", "qty < -1"})
    void omitsMissingAmbiguousCommentedOrPartialReferences(String ref) {
        var report = (ReviewV4)((Success)call(json(ITEM.replace("qty < 0",ref)))).output();
        assertThat(report.findings()).isEmpty();
        assertThat(report.omittedCount()).isOne();
    }

    @Test void rejectsInventedIdsAndMetricsEvenWithinProposedTests() {
        for (String id : List.of("E1", "E9")) assertThat(call(json(ITEM.replace("E2",id))))
                .isEqualTo(new Failure(ReviewError.INVALID_EVIDENCE,false));
        assertThat(call(json(ITEM.replace("return 0","maxCcn=88"))))
                .isEqualTo(new Failure(ReviewError.METRIC_MISMATCH,false));
    }

    @Test void rejectsBadShapesAndModelLineNumbers() {
        for (var invalid : List.of(json(ITEM.replace("\"title\":", "\"startLine\":100,\"title\":")),
                json(ITEM.replace("MEDIUM","URGENT")),json(ITEM.replace("qty=-1","  ")),
                json(ITEM.replace("\"E2\"","\"E2\",\"E2\"")),json(ITEM,ITEM,ITEM,ITEM),
                json(ITEM.replace("[{\"input\":\"qty=-1\",\"expected\":\"return 0\"}]","[]")),
                json() + "{}",json(ITEM.replace("\"title\":","\"title\":\"other\",\"title\":")))) {
            assertThat(call(invalid)).as(invalid).isEqualTo(new Failure(ReviewError.INVALID_OUTPUT,false));
        }
    }

    @Test void suppressesPlaceholderTestCases() {
        var report = (ReviewV4)((Success)call(json(ITEM.replace("return 0","Hoạt động đúng")))).output();
        assertThat(report.findings()).isEmpty();
        assertThat(report.omittedCount()).isOne();
    }
}
