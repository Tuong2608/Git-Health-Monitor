package com.example.demo.aireview;

import static com.example.demo.aireview.LlmReviewService.*;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import tools.jackson.databind.json.JsonMapper;

/** Explicit command-line experiment. Never starts with the application or the test suite. */
public final class PairedReviewBenchmark {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    record Sample(int id, String repo, String sha, String path, int start, int end, String code, String sha256) {}
    record Job(Sample sample, Version version, int round) {}

    static VerifiedReviewContext context(Sample s, Version v) {
        if (!s.sha256().equals(sha256Hex(s.code())) || s.code().lines().count() != s.end()-s.start()+1)
            throw new IllegalArgumentException("Invalid sample " + s.id());
        var source = new SourceExcerpt(s.sha(), s.path(), s.start(), s.end(), s.code());
        var refs = new LinkedHashMap<String,EvidenceReference>();
        refs.put("E1", new EvidenceReference("E1","SNAPSHOT_METRICS","Git metrics unavailable",s.sha(),s.path()));
        refs.put("E2", new EvidenceReference("E2","SOURCE_EXCERPT","Selected method",s.sha(),s.path()));
        var metrics = new MetricEvidence(null,null,null,null,null,null,null,null,"CODE_ONLY");
        var analysis = ReviewAnalysis.analyze(source, metrics, v);
        var c = new VerifiedReviewContext(UUID.randomUUID().toString(), s.repo(), s.sha(), "" + s.id(), s.sha(),
                "paired-code-only",null,metrics,null,List.of(source),refs,null,null,analysis);
        String hash = computeContextHash(c);
        return ReviewContextBuilder.withConsent(c, new ConsentReceipt(true,hash,Instant.now()),hash);
    }

    private static boolean retryable(String code) {
        return switch (ReviewError.valueOf(code)) {
            case PROVIDER_RATE_LIMITED, PROVIDER_UNAVAILABLE, RATE_LIMITED, PROVIDER_FAILED, DEADLINE_EXCEEDED, CANCELLED -> true;
            default -> false;
        };
    }

    public static void main(String[] args) throws Exception {
        if (args.length < 1 || args.length > 3 || (args.length >= 2 && !"--live".equals(args[1])))
            throw new IllegalArgumentException("samples.json [--live [previous.jsonl]]");
        var samples = JSON.readValue(Files.readString(Path.of(args[0])), Sample[].class);
        if (samples.length != 60) throw new IllegalArgumentException("60 paired samples required");
        var jobs = new ArrayDeque<Job>();
        for (int i = 0; i < 60; i++) {
            int k = i / 3 + 20 * (i % 3);
            var s = samples[k];
            if (s.id() != k + 1) throw new IllegalArgumentException("Invalid order");
            for (var v : i % 2 == 0 ? List.of(Version.V5, Version.V51) : List.of(Version.V51, Version.V5)) {
                var c = context(s,v);
                if (!"PARSED".equals(c.analysis().status())) throw new IllegalArgumentException("Parse " + s.id());
                if (v == Version.V51) {
                    var auto = context(s,Version.AUTO);
                    var selected = Version.AUTO.resolve(auto.analysis());
                    if (!auto.contextHash().equals(context(s,selected).contextHash()))
                        throw new IllegalStateException("Different AUTO input " + s.id());
                }
                jobs.add(new Job(s, v, 1));
            }
        }
        if (args.length == 1) {
            System.out.println("Prepared " + jobs.size() + " contexts. No provider calls.");
            return;
        }
        if (args.length == 3) {
            for (String line : Files.readAllLines(Path.of(args[2]))) {
                var row = JSON.readTree(line);
                int id = row.get("id").asInt();
                var version = Version.valueOf(row.get("version").asString());
                var sample = samples[id - 1];
                int round = row.get("round").asInt();
                if (!sample.sha256().equals(row.get("sha256").asString()) || !jobs.remove(new Job(sample,version,round)))
                    throw new IllegalArgumentException("Unexpected sample or duplicate " + id);
                if (row.has("error") && round < 3 && retryable(row.get("error").asString()))
                    jobs.addLast(new Job(sample,version,round + 1));
            }
        }
        var provider = new HttpLlmProviderAdapter(new HttpLlmProviderAdapter.Config("mistral",
                URI.create("https://api.mistral.ai/v1/chat/completions"), "codestral-latest",
                System.getenv("APP_AI_REVIEW_PROVIDER_API_KEY"),16384,2048,null,null,null));
        var engines = new EnumMap<Version,LlmReviewService>(Version.class);
        // Two calls per minute across both arms. Share the same cooldown with all retries.
        long ready = System.currentTimeMillis() + (args.length == 3 ? 31000 : 0);
        while (!jobs.isEmpty()) {
            Job job = jobs.removeFirst();
            Sample s = job.sample();
            Version v = job.version();
            var service = engines.computeIfAbsent(v, ver -> new LlmReviewService(ver, provider));
            Thread.sleep(Math.max(0,ready - System.currentTimeMillis()));
            var c = context(s,v);
            ready = System.currentTimeMillis() + 31000;
            var result = service.review(c,new ReviewBudget(Instant.now().plusSeconds(35),16384,2048,16384,()->false));
            var row = new LinkedHashMap<String,Object>();
            row.put("id",s.id()); row.put("sha256", s.sha256()); row.put("version",v); row.put("round",job.round());
            row.put("eligible",c.analysis().hasProbes());
            if (result instanceof Success success) {
                var r = (ReviewV5)success.output();
                row.put("metadata", success.metadata()); row.put("omitted",r.omittedCount());
                // Only validated test suggestions for on-site scoring. Never print the prompt or raw response.
                var items = new ArrayList<Object>();
                for (int n = 0; n < r.findings().size(); n++) {
                    var f = r.findings().get(n);
                    var check = r.checks().get(n);
                    var cases = new ArrayList<Object>();
                    for (int m = 0; m < f.testCases().size(); m++) {
                        var t = f.testCases().get(m);
                        var q = check.cases().get(m);
                        cases.add(Map.of("input",t.input(),"expected",t.expected(),"branch",q.verdict(),
                                "step",q.statement()==null ? "NONE" : q.statement().status().name()));
                    }
                    items.add(Map.of("line",f.startLine(),"observation",f.observation(),"cases",cases));
                }
                row.put("items",items);
            } else {
                var f = (Failure)result;
                row.put("error",f.code());
                if (f.userMayRetry() && retryable(f.code().name())) {
                    int delay = Math.max(61, f.retryAfterSeconds());
                    row.put("waitSeconds", delay);
                    ready = System.currentTimeMillis() + delay * 1000L;
                    if (job.round() < 3) jobs.addLast(new Job(s,v,job.round()+1));
                }
            }
            System.out.println(JSON.writeValueAsString(row));
            System.out.flush();
            if (result instanceof Failure f && f.code() == ReviewError.PROVIDER_CONFIGURATION) return;
        }
    }
}
