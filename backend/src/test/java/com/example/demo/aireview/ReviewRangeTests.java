package com.example.demo.aireview;

import static org.assertj.core.api.Assertions.assertThat;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class ReviewRangeTests {
    @Test void capsAtPhysicalLinesAndUtf8Bytes() {
        var range = ReviewRange.bounded(Collections.nCopies(301, "x"), 2, 301, "test", 5);
        assertThat(range.endLine()).isEqualTo(201);
        assertThat(range.truncated()).isTrue();
        var multi = ReviewRange.bounded(List.of("à".repeat(4096), "x"), 1, 2, "test", 4);
        assertThat(multi.endLine()).isEqualTo(1);
        assertThat(multi.truncated()).isTrue();
    }

    @Test void noSelectionForEmptyBlob() {
        assertThat(ReviewRange.suggest(List.of(), null).endLine()).isZero();
    }
}
