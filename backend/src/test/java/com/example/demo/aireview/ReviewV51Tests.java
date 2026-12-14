package com.example.demo.aireview;

import static com.example.demo.aireview.LlmReviewService.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class ReviewV51Tests {
    private static final String CODE = """
            int test(boolean ok) {
                if (ok) return 0;
                throw new IllegalArgumentException();
            }""";
    private static VerifiedReviewContext ctx(String src, Version v) {
        return PairedReviewBenchmark.context(new PairedReviewBenchmark.Sample(1,"fixture",
                ReviewV4Tests.SHA,"Test.java",11,10 + (int)src.lines().count(),src,sha256Hex(src)), v);
    }
    private static ProviderResponse answer(String ref,String input,String flag,String next) {
        String item = ReviewV4Tests.ITEM.replace("qty < 0", ref).replace("qty=-1",input)
                .replace("\"expected\":","\"conditionTrue\":" + flag + ",\"nextStatement\":" +
                        JsonMapper.builder().build().writeValueAsString(next) + ",\"expected\":");
        return new ProviderResponse("{\"riskSummary\":\"Check\",\"findings\":[" + item +
                "],\"limitations\":[\"Test only\"]}","test","stub",100,50);
    }
    private ReviewV5 report(String source, String ref, String input, String flag, String next) {
        var service = new LlmReviewService((p,b) -> {
            assertThat(p.promptVersion()).isEqualTo("ai-review/v5.1");
            assertThat(p.schemaVersion()).isEqualTo("ai-review-output/v5.1");
            assertThat(p.userMessage()).doesNotContain("entersThen","onTrue","onFalse");
            return answer(ref,input,flag,next);
        });
        return (ReviewV5)((Success)service.review(ctx(source,Version.V51),ReviewV5Tests.budget())).output();
    }

    @Test void shortNonUniqueConditionIsBoundToSourceAndFalseDoesNotDisappear() {
        var result = report(CODE,"B1","B1.P2","false","throw new IllegalArgumentException();");
        var f = result.findings().getFirst();
        assertThat(f.startLine()).isEqualTo(12);
        assertThat(f.codeReference()).isEqualTo("ok");
        var t = f.testCases().getFirst();
        assertThat(t.input()).isEqualTo("ok=false");
        assertThat(t.conditionTrue()).isFalse();
        var c = result.checks().getFirst().cases().getFirst();
        assertThat(c.verdict()).isEqualTo(ReviewV5.Verdict.VERIFIED);
        assertThat(c.statement().status()).isEqualTo(ReviewV51.StatementMatch.MATCH);
        assertThat(c.statement().actual().line()).isEqualTo(13);
        assertThat(JsonMapper.builder().build().writeValueAsString(result)).doesNotContain("branchIndex","indexed");
    }

    @ParameterizedTest @CsvSource({
            "B1.P1,true,return 0;,VERIFIED,MATCH",
            "B1.P1,true,return 1;,VERIFIED,DIFFERENT",
            "B1.P2,true,return 0;,CONTRADICTED,DIFFERENT",
            "ok = true,false,return 0;,CONTRADICTED,MATCH",
            "ok=true, null,return 0;,UNVERIFIED,UNVERIFIED",
            "ok=true with admin,true,return 0;,UNVERIFIED,UNVERIFIED"})
    void independentChecks(String input,String flag,String statement,ReviewV5.Verdict branch,
                           ReviewV51.StatementMatch next) {
        var c = report(CODE,"B1",input,flag,statement).checks().getFirst().cases().getFirst();
        assertThat(c.verdict()).isEqualTo(branch);
        assertThat(c.statement().status()).isEqualTo(next);
    }

    @Test void repeatedConditionOnOneLineSelectsCorrectCall() {
        var result = report("if (ok) one(); if (ok) two();","B2","B2.P1","true","two();");
        var s = result.checks().getFirst().cases().getFirst().statement();
        assertThat(s.status()).isEqualTo(ReviewV51.StatementMatch.MATCH);
        assertThat(s.actual().code()).isEqualTo("two();");
    }

    @ParameterizedTest @CsvSource({"B1,B2.P1","B2,B1.P1","B1,B1.P9","B1.P1,B1.P1","B999,true","return 0;,B1.P1"})
    void dropsDanglingOrMismatchedIds(String ref,String input) {
        var r = report(CODE,ref,input,"true",null);
        assertThat(r.findings()).isEmpty();
        assertThat(r.omittedCount()).isOne();
    }

    @ParameterizedTest @ValueSource(strings={
            "if (ok) { if (b) use(); }", "if (ok) return\n 0;", "if (ok) { }"})
    void neverGuessesAnIndirectStep(String source) {
        var c = report(source,"B1","B1.P1","true","return 0;").checks().getFirst().cases().getFirst();
        assertThat(c.statement().status()).isEqualTo(ReviewV51.StatementMatch.UNVERIFIED);
    }

    @Test void retainsLiteralReferencesAndDoesNotGuessMissingPredictions() {
        var r = report(CODE,"return 0;","ok=true","null",null);
        assertThat(r.findings()).hasSize(1);
        assertThat(r.checks().getFirst().verdict()).isEqualTo(ReviewV5.Verdict.UNVERIFIED);
        assertThat(r.checks().getFirst().cases().getFirst().statement()).isNull();
    }

    @Test void consentCannotBeReusedAcrossProfilesAndV5IsFrozen() {
        var indexed = ctx(CODE,Version.V51);
        var legacy = ctx(CODE,Version.V5);
        assertThat(ReviewV5.prompt("").promptHash()).isEqualTo("f2d33fcb3abd1de9e8bf7e98e747dc15350ca28e86fe95291fef11be6ad69a1c");
        assertThat(contextJson(indexed)).contains("B1.P1","ok=true").doesNotContain("entersThen","onTrue","onFalse");
        assertThat(contextJson(legacy)).doesNotContain("B1.P1");
        assertThat(indexed.contextHash()).isNotEqualTo(legacy.contextHash());
        var service = new LlmReviewService((p,b) -> { throw new AssertionError(); });
        assertThat(service.review(legacy, ReviewV5Tests.budget())).isEqualTo(new Failure(ReviewError.CONSENT_REQUIRED,false));
    }

    @Test @SuppressWarnings("unchecked")
    void reviewApiPropagatesRetryAfterAndDoesNotWriteAudit() throws Exception {
        var context = ctx(CODE, Version.V51);
        var builder = mock(ReviewContextBuilder.class);
        when(builder.build(1,2,11,14,Version.V51)).thenReturn(context);
        var db = mock(org.springframework.jdbc.core.JdbcTemplate.class);
        var providers = (org.springframework.beans.factory.ObjectProvider<LLMProviderAdapter>)
                mock(org.springframework.beans.factory.ObjectProvider.class);
        LLMProviderAdapter adapter = (p,b) -> { throw new HttpLlmProviderAdapter.RetryLater(429,12); };
        when(providers.getIfAvailable()).thenReturn(adapter);
        when(providers.getObject()).thenReturn(adapter);
        var controller = new AiReviewController(builder,providers,db,true,10000);
        org.springframework.test.util.ReflectionTestUtils.setField(controller,"promptVersion",Version.V51);
        try {
            var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(controller).build();
            mvc.perform(post("/api/snapshots/1/files/2/ai-reviews")
                    .contentType("application/json")
                    .content(JsonMapper.builder().build().writeValueAsString(
                            new AiReviewController.Selection(11,14,context.contextHash(),true))))
                    .andExpect(status().isTooManyRequests())
                    .andExpect(header().string("Retry-After","12"))
                    .andExpect(jsonPath("$.retryAfterSeconds").value(12))
                    .andExpect(jsonPath("$.code").value("PROVIDER_RATE_LIMITED"));
            verifyNoInteractions(db);
        } finally { controller.stop(); }
    }

    @ParameterizedTest @CsvSource(delimiter = '|', value = {
            "if (ok) run(); | V51",
            "if (x == y) return true; | V5",
            "return name; | V5",
            "if (x { | V5"})
    void automaticProfileUsesOneIdenticalPromptEvenWhenResultsAreEmpty(String source, Version expected) {
        var fixed = ctx(source,expected);
        var automatic = ctx(source,Version.AUTO);
        assertThat(automatic.contextHash()).isEqualTo(fixed.contextHash());
        var actual = new AtomicInteger();
        var engine = new LlmReviewService((p,b) -> {
            actual.incrementAndGet();
            String input = contextJson(fixed);
            assertThat(p).isEqualTo(expected == Version.V51 ? ReviewV51.prompt(input) : ReviewV5.prompt(input));
            return new ProviderResponse("""
                    {"riskSummary":"No findings","findings":[],"limitations":["Test"]}
                    ""","fixture","test",0,0);
        });
        var result = (Success)engine.review(automatic,ReviewV5Tests.budget());
        assertThat(((ReviewV5)result.output()).findings()).isEmpty();
        assertThat(actual.get()).isOne();
    }

    @Test void parsesBoundedRetryHints() {
        var now = Instant.parse("2026-12-14T00:00:00Z");
        assertThat(HttpLlmProviderAdapter.retrySeconds("Mon, 14 Dec 2026 00:00:07 GMT",now)).isEqualTo(7);
        for (var value : new String[]{null, "-1", "99999999999999", "invalid", "Mon, 14 Dec 2026 00:00:00 GMT"})
            assertThat(HttpLlmProviderAdapter.retrySeconds(value,now)).isZero();
    }

    @ParameterizedTest @CsvSource({"429,PROVIDER_RATE_LIMITED", "503,PROVIDER_UNAVAILABLE"})
    void carriesRetryAfterWithoutAutomaticResubmission(int status, ReviewError error) throws Exception {
        var calls = new AtomicInteger();
        var http = HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        try {
            http.createContext("/", ex -> {
                calls.incrementAndGet();
                ex.getRequestBody().readAllBytes();
                ex.getResponseHeaders().set("Retry-After","9");
                ex.sendResponseHeaders(status, -1);
                ex.close();
            });
            http.start();
            var adapter = new HttpLlmProviderAdapter(new HttpLlmProviderAdapter.Config("mock",
                    URI.create("http://127.0.0.1:"+http.getAddress().getPort()+"/"),"model","test",16384,2048,null,null,null));
            var f = new LlmReviewService(adapter).review(ctx(CODE, Version.V51),ReviewV5Tests.budget());
            assertThat(f).isEqualTo(new Failure(error,true,9));
            assertThat(calls.get()).isOne();
        } finally { http.stop(0); }
    }
}
