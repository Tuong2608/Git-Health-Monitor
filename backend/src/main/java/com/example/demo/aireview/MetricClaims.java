package com.example.demo.aireview;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import static com.example.demo.aireview.LlmReviewService.*;

/** Check explicit named numeric claims, not general natural language truth. */
final class MetricClaims {
    private MetricClaims() {}

    private record Rule(Pattern pattern, Number expected, boolean ratio, boolean whole) {}

    private static final String VALUE = "(?<value>[+−-]?\\d+(?:[.,]\\d+)?)(?![\\d]|[.,]\\d)(?<pct>\\s*%)?";
    private static final String LINK = "\\s*(?:[:=≈]|là|bằng|đạt|ở mức|lên tới|lên đến|có giá trị|is|of)?\\s*";
    private static final int FLAGS = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS;
    private static Rule named(String name, Number expected, boolean ratio, boolean whole) {
        return new Rule(Pattern.compile("\\b(?:" + name + ")" + LINK + VALUE, FLAGS), expected, ratio, whole);
    }

    /** A negative result rejects the entire response, including claims about missing measurements. */
    static int check(ReviewOutput output, MetricEvidence m) {
        List<String> fields = new ArrayList<>(output.limitations());
        fields.add(output.riskSummary());
        output.evidence().forEach(e -> fields.add(e.explanation()));
        output.reviewChecklist().forEach(a -> fields.add(a.text()));
        output.refactorSuggestions().forEach(a -> fields.add(a.text()));
        return checkFields(fields, m);
    }

    static int checkFields(List<String> fields, MetricEvidence m) {
        var rules = new ArrayList<Rule>();
        rules.add(named("hotspot(?:[ _-]?score)?|điểm nóng", m == null ? null : m.hotspotScore(), true, false));
        rules.add(named("max[ _-]?ccn|ccn (?:lớn nhất|cao nhất|tối đa|max)", m == null ? null : m.maxCcn(), false, true));
        rules.add(named("avg[ _-]?ccn|ccn (?:trung bình|avg)", m == null ? null : m.avgCcn(), false, false));
        rules.add(named("hhi", m == null ? null : m.hhi(), true, false));
        rules.add(named("churn|tổng số dòng thay đổi", m == null ? null : m.churn(), false, true));
        rules.add(named("nloc|số dòng mã", m == null ? null : m.nloc(), false, true));
        rules.add(named("function[ _-]?count|số hàm", m == null ? null : m.functionCount(), false, true));
        var frequency = m == null ? null : m.changeFrequency();
        rules.add(named("change[ _-]?frequency|tần suất(?: (?:sửa|thay đổi))?", frequency, false, true));
        rules.add(new Rule(Pattern.compile("(?<![\\d.,])" + VALUE +
                "\\s+(?:lần sửa|lần thay đổi|commits? (?:sửa|thay đổi))\\b", FLAGS), frequency, false, true));

        int checked = 0;
        for (String field : fields) {
            String clean = field.replace("*", "").replace("`", "").replace('\u00a0', ' ');
            for (Rule rule : rules) {
                var match = rule.pattern().matcher(clean);
                while (match.find()) {
                    boolean percent = match.group("pct") != null;
                    if (rule.expected() == null || (percent && !rule.ratio())) return -1;
                    String literal = match.group("value").replace('−','-');
                    var reported = new BigDecimal(literal.replace(',', '.'));
                    var actual = new BigDecimal(rule.expected().toString());
                    if (percent) actual = actual.movePointRight(2);
                    // Permit displayed decimal rounding but never round 0.51 to a whole score of 1.
                    if (reported.compareTo(actual) != 0 &&
                            (rule.whole() || reported.signum() == 0 || (!percent && reported.scale() == 0) ||
                            reported.compareTo(actual.setScale(reported.scale(), RoundingMode.HALF_UP)) != 0))
                        return -1;
                    checked++;
                }
            }
        }
        return checked;
    }
}
