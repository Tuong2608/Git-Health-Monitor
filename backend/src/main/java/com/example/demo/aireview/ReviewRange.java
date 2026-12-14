package com.example.demo.aireview;

import static com.example.demo.aireview.LlmReviewService.MAX_LINES_PER_SECTION;
import static com.example.demo.aireview.LlmReviewService.MAX_SOURCE_BYTES;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import tools.jackson.databind.json.JsonMapper;

/** A local hint only. Preview and submission still rebuild and verify the selected excerpt. */
public record ReviewRange(int lineCount, int startLine, int endLine, String functionName,
                          Integer maxCcn, boolean truncated) {
    private static final Semaphore SLOTS = new Semaphore(2);
    private static final JsonMapper JSON = JsonMapper.builder().build();
    // The XML used for snapshot metrics omits end_line. Ask the same Lizard installation
    // for the function boundaries, without checking out files or executing project code.
    private static final String LOCATE = """
            import json, lizard, sys
            source = sys.stdin.buffer.read().decode('utf-8')
            functions = lizard.analyze_file.analyze_source_code('Review.java', source).function_list
            if functions:
                f = min(functions, key=lambda x: (-x.cyclomatic_complexity, x.start_line))
                print(json.dumps([f.name[:100], f.start_line, f.end_line, f.cyclomatic_complexity]))
            """;

    static ReviewRange suggest(List<String> lines, Integer expectedCcn) {
        var fallback = bounded(lines, 1, Math.min(20, lines.size()), null, null);
        if (expectedCcn == null || lines.isEmpty() || !SLOTS.tryAcquire()) return fallback;
        try {
            Process process = new ProcessBuilder("python", "-c", LOCATE)
                    .redirectError(ProcessBuilder.Redirect.DISCARD).start();
            try {
                // Writing a large blob must not block the timeout on the request thread.
                Thread writer = Thread.startVirtualThread(() -> {
                    try (var input = process.getOutputStream()) {
                        input.write(String.join("\n", lines).getBytes(StandardCharsets.UTF_8));
                    } catch (IOException e) {
                        process.destroyForcibly();
                    }
                });
                if (!process.waitFor(5, TimeUnit.SECONDS) || process.exitValue() != 0) return fallback;
                writer.join();
                try (var output = process.getInputStream()) {
                    var result = JSON.readTree(output.readNBytes(2048));
                    if (result == null || !result.isArray() || result.size() != 4) return fallback;
                    int start = result.get(1).asInt(), end = result.get(2).asInt();
                    if (start < 1 || end < start || end > lines.size()
                            || result.get(3).asInt() != expectedCcn) return fallback;
                    return bounded(lines, start, end, result.get(0).asString(), expectedCcn);
                }
            } finally {
                if (process.isAlive()) process.destroyForcibly();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return fallback;
        } catch (IOException | tools.jackson.core.JacksonException e) {
            return fallback;
        } finally {
            SLOTS.release();
        }
    }

    static ReviewRange bounded(List<String> lines, int start, int last, String name, Integer ccn) {
        int bytes = 0, end = start - 1;
        while (end < last && end - start + 1 < MAX_LINES_PER_SECTION) {
            bytes += lines.get(end).getBytes(StandardCharsets.UTF_8).length + (end >= start ? 1 : 0);
            if (bytes > MAX_SOURCE_BYTES) break;
            end++;
        }
        return new ReviewRange(lines.size(), start, end, name, ccn, end < last);
    }
}
