package com.example.demo.aireview;

import static com.example.demo.aireview.LlmReviewService.*;

import com.github.javaparser.JavaParser;
import com.github.javaparser.ParserConfiguration;
import com.github.javaparser.ast.Node;
import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.expr.*;
import com.github.javaparser.ast.stmt.*;
import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.Semaphore;

/** Pure analysis of one bounded excerpt. No class loading, project checkout or execution. */
public record ReviewAnalysis(String status, List<Method> methods, int conditions, int loops,
                             int depth, int returns, int throwsCount, List<Branch> branches,
                             GitFocus git, @com.fasterxml.jackson.annotation.JsonIgnore boolean indexed) {
    public record Method(int line, String signature) {}
    public record Probe(String input, boolean entersThen) {}
    public record Step(int line, String code) {}
    public record Branch(int line, String condition, List<Probe> probes, Step onTrue, Step onFalse) {
        boolean matches(String code) {
            if (condition.equals(code)) return true;
            // V4 has already resolved this exact, unique source fragment on this line.
            return code.matches("if\\s*\\(\\s*" + java.util.regex.Pattern.quote(condition)
                    + "\\s*\\)\\s*\\{?");
        }
    }
    public record GitFocus(String mode, String reason, String action) {}
    private static final Semaphore SLOTS = new Semaphore(2);
    private static final int MAX_BRANCHES = 6;
    private static final BigDecimal REVIEW_THRESHOLD = new BigDecimal("0.75");

    /** The provider may see the chosen inputs, never the answers used to check its predictions. */
    record SuggestedBranch(int line, String condition, List<String> probes) {}
    record Hints(String status, List<Method> methods, int conditions, int loops, int depth, int returns,
                 int throwsCount, List<SuggestedBranch> branches, GitFocus git) {}
    Object hints() {
        if (indexed) return ReviewV51.hints(this);
        return new Hints(status, methods, conditions, loops, depth, returns, throwsCount,
                branches.stream().map(b -> new SuggestedBranch(b.line(), b.condition(),
                        b.probes().stream().map(Probe::input).toList())).toList(), git);
    }

    boolean hasProbes() {
        return branches.stream().anyMatch(b -> !b.probes().isEmpty());
    }

    static ReviewAnalysis analyze(SourceExcerpt source, MetricEvidence metrics) {
        return analyze(source, metrics, Version.V5);
    }

    static ReviewAnalysis analyze(SourceExcerpt source, MetricEvidence metrics, Version version) {
        if (version == Version.AUTO) {
            // The profile is fixed before preview and does not depend on the provider's answer.
            var indexed = analyze(source, metrics, Version.V51);
            if (indexed.hasProbes()) return indexed;
            return new ReviewAnalysis(indexed.status, indexed.methods, indexed.conditions, indexed.loops, indexed.depth,
                    indexed.returns, indexed.throwsCount, indexed.branches, indexed.git, false);
        }
        boolean indexed = version == Version.V51;
        if (source == null || !source.path().endsWith(".java")) return empty("UNSUPPORTED", metrics, indexed);
        if (!SLOTS.tryAcquire()) throw ReviewContextBuilder.fail(
                org.springframework.http.HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED");
        try {
            String body = source.content();
            if (body == null || body.isBlank() || body.length() > MAX_SOURCE_BYTES)
                return empty("INCOMPLETE", metrics, indexed);
            var parser = new JavaParser(new ParserConfiguration()
                    .setLanguageLevel(ParserConfiguration.LanguageLevel.JAVA_21)
                    .setTabSize(1).setAttributeComments(false));
            // A complete compilation unit, a member selection, or a sequence of complete statements.
            var unit = parser.parse(body);
            if (unit.isSuccessful())
                return inspect(unit.getResult().orElseThrow(), source, 0, metrics, indexed);
            var members = parser.parse("class Selected {\n" + body + "\n}");
            if (members.isSuccessful())
                return inspect(members.getResult().orElseThrow(), source, 1, metrics, indexed);
            var block = parser.parseBlock("{\n" + body + "\n}");
            if (block.isSuccessful())
                return inspect(block.getResult().orElseThrow(), source, 1, metrics, indexed);
            return empty("INCOMPLETE", metrics, indexed);
        } catch (RuntimeException | StackOverflowError malformed) {
            return empty("INCOMPLETE", metrics, indexed);
        } finally {
            SLOTS.release();
        }
    }

    private static ReviewAnalysis empty(String status, MetricEvidence m, boolean indexed) {
        return new ReviewAnalysis(status, List.of(), 0, 0, 0, 0, 0, List.of(), focus(m, 0), indexed);
    }

    private static GitFocus focus(MetricEvidence m, int conditions) {
        String target = conditions > 0 ? "các nhánh trong đoạn chọn" : "hành vi của đoạn chọn";
        if (m == null || m.changeFrequency() == null)
            return new GitFocus("UNKNOWN", "Thiếu lịch sử sửa file.", "Đối chiếu " + target + " với yêu cầu.");
        int count = m.changeFrequency();
        if (count < 2)
            return new GitFocus("LIMITED", "Trong kỳ có " + count + " commit sửa file, chưa đủ để suy ra xu hướng.",
                    "Kiểm tra " + target + " theo mã hiện tại.");
        boolean priority = m.hotspotScore() != null && m.hotspotScore().compareTo(REVIEW_THRESHOLD) >= 0;
        String reason = count + " commit sửa file" + (m.churn() == null ? "" : ", tổng " + m.churn() + " dòng thêm và xóa")
                + (m.hotspotScore() == null ? "." : ", điểm hotspot " + m.hotspotScore().setScale(4, java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString() + ".");
        return new GitFocus(priority ? "HOTSPOT" : "HISTORY", reason,
                (priority ? "Ưu tiên kiểm thử hồi quy " : "So sánh ") + target + " với snapshot trước nếu có.");
    }

    private static ReviewAnalysis inspect(Node root, SourceExcerpt source, int pad, MetricEvidence m, boolean indexed) {
        var methods = new ArrayList<Method>();
        var branches = new ArrayList<Branch>();
        int conditions = 0, loops = 0, depth = 0, returns = 0, throwsCount = 0;
        String[] lines = source.content().split("\n", -1);
        for (Node node : root.stream().toList()) {
            if (node instanceof MethodDeclaration method && methods.size() < 4) {
                String signature = method.getDeclarationAsString(false, false, true);
                if (signature.length() > 160) signature = method.getTypeAsString() + " " + method.getNameAsString()
                        + "(" + method.getParameters().stream().map(p -> p.getTypeAsString())
                        .collect(java.util.stream.Collectors.joining(", ")) + ")";
                if (signature.length() <= 160)
                    methods.add(new Method(method.getName().getBegin().orElseThrow().line - pad + source.startLine() - 1, signature));
            }
            if (node instanceof ReturnStmt) returns++;
            if (node instanceof ThrowStmt) throwsCount++;
            if (!control(node)) continue;
            int level = 1;
            for (Node p = node.getParentNode().orElse(null); p != null; p = p.getParentNode().orElse(null))
                if (control(p)) level++;
            depth = Math.max(depth, level);
            if (!(node instanceof IfStmt stmt)) {
                loops++;
                continue;
            }
            conditions++;
            if (branches.size() >= MAX_BRANCHES) continue;
            var expression = stmt.getCondition();
            var r = expression.getRange().orElseThrow();
            int index = r.begin.line - pad - 1;
            if (index < 0 || index >= lines.length || r.begin.line != r.end.line || r.end.column > lines[index].length()) continue;
            String literal = lines[index].substring(r.begin.column - 1, r.end.column);
            if (literal.length() > 140) continue;
            int line = source.startLine() + index;
            branches.add(new Branch(line, literal, probes(expression, false),
                    step(stmt.getThenStmt(), lines, pad, source.startLine()),
                    step(stmt.getElseStmt().orElseGet(() -> indexed ? nextSibling(stmt) : null), lines, pad, source.startLine())));
        }
        return new ReviewAnalysis("PARSED", List.copyOf(methods), conditions, loops, depth, returns,
                throwsCount, List.copyOf(branches), focus(m, conditions), indexed);
    }

    // A false if without else falls through only to the next sibling in the same block.
    private static Statement nextSibling(IfStmt stmt) {
        if (!(stmt.getParentNode().orElse(null) instanceof BlockStmt block)) return null;
        for (int i = 0; i + 1 < block.getStatements().size(); i++)
            if (block.getStatement(i) == stmt) return block.getStatement(i + 1);
        return null;
    }

    // Only the first direct statement, never an inferred outcome of a nested branch or call.
    private static Step step(Statement stmt, String[] lines, int pad, int startLine) {
        if (stmt instanceof BlockStmt block) {
            if (block.getStatements().isEmpty()) return null;
            stmt = block.getStatement(0);
        }
        if (!(stmt instanceof ReturnStmt || stmt instanceof ThrowStmt || stmt instanceof ExpressionStmt))
            return null;
        var range = stmt.getRange().orElseThrow();
        int index = range.begin.line - pad - 1;
        if (index < 0 || index >= lines.length || range.begin.line != range.end.line
                || range.end.column > lines[index].length()) return null;
        String code = lines[index].substring(range.begin.column - 1, range.end.column);
        return code.length() <= 180 ? new Step(startLine + index, code) : null;
    }

    private static boolean control(Node n) {
        return n instanceof IfStmt || n instanceof ForStmt || n instanceof ForEachStmt
                || n instanceof WhileStmt || n instanceof DoStmt;
    }

    // Each probe is a local assumption at the point of evaluation, not a path through the method.
    private static List<Probe> probes(Expression expr, boolean negate) {
        if (expr instanceof EnclosedExpr e) return probes(e.getInner(), negate);
        if (expr instanceof UnaryExpr u && u.getOperator() == UnaryExpr.Operator.LOGICAL_COMPLEMENT)
            return probes(u.getExpression(), !negate);
        // Short circuit: one assumption suffices when the first operand determines the outcome.
        // For guarded dates both reads must denote the same value at the condition.
        if (expr instanceof BinaryExpr binary && (binary.getOperator() == BinaryExpr.Operator.AND
                || binary.getOperator() == BinaryExpr.Operator.OR)) {
            boolean and = binary.getOperator() == BinaryExpr.Operator.AND;
            var left = probes(binary.getLeft(), false);
            var results = new ArrayList<Probe>();
            for (var p : left) {
                if (p.entersThen() != and) results.add(new Probe(p.input(), p.entersThen() ^ negate));
            }
            if (binary.getLeft() instanceof BinaryExpr guard && guard.getRight().isNullLiteralExpr()
                    && (and && guard.getOperator() == BinaryExpr.Operator.NOT_EQUALS
                        || !and && guard.getOperator() == BinaryExpr.Operator.EQUALS)) {
                String lhs = guard.getLeft().toString();
                for (var p : probes(binary.getRight(), false)) {
                    if (p.input().startsWith(lhs + "=") && p.input().matches(".+=(YESTERDAY|TODAY|TOMORROW)"))
                        results.add(new Probe(p.input(), p.entersThen() ^ negate));
                }
            }
            return List.copyOf(results);
        }
        // This rule assumes JDK LocalDate semantics. The UI shows that assumption explicitly.
        if (expr instanceof MethodCallExpr call && call.getArguments().size() == 1
                && call.getScope().isPresent() && call.getArgument(0).toString().equals("LocalDate.now()")
                && Set.of("isBefore", "isAfter").contains(call.getNameAsString())) {
            String value = call.getScope().get().toString();
            if (!simple(value)) return List.of();
            boolean after = call.getNameAsString().equals("isAfter");
            return List.of(new Probe(value + "=YESTERDAY", !after ^ negate),
                    new Probe(value + "=TODAY", negate), new Probe(value + "=TOMORROW", after ^ negate));
        }
        if (expr instanceof BinaryExpr b && simple(b.getLeft().toString())) {
            String lhs = b.getLeft().toString();
            String op = b.getOperator().asString();
            if (b.getRight().isNullLiteralExpr() && Set.of("==", "!=").contains(op)) {
                boolean onNull = op.equals("==") ^ negate;
                return List.of(new Probe(lhs + "=null", onNull), new Probe(lhs + "=NON_NULL", !onNull));
            }
            String rhs = b.getRight().toString();
            if (rhs.matches("-?(0|[1-9][0-9]{0,5})") && Set.of("<", "<=", ">", ">=", "==", "!=").contains(op)) {
                int boundary = Integer.parseInt(rhs);
                List<Probe> result = new ArrayList<>();
                for (int i = boundary - 1; i <= boundary + 1; i++) {
                    boolean enters = switch (op) {
                        case "<" -> i < boundary;
                        case "<=" -> i <= boundary;
                        case ">" -> i > boundary;
                        case ">=" -> i >= boundary;
                        case "==" -> i == boundary;
                        default -> i != boundary;
                    };
                    result.add(new Probe(lhs + "=" + i, enters ^ negate));
                }
                return List.copyOf(result);
            }
        }
        String value = expr.toString();
        if ((expr instanceof MethodCallExpr || expr instanceof NameExpr) && simple(value))
            return List.of(new Probe(value + "=true", !negate), new Probe(value + "=false", negate));
        return List.of();
    }

    private static boolean simple(String text) {
        return text.length() <= 70 && text.matches("[a-zA-Z_$][\\w$]*(?:\\(\\))?(?:\\.[a-zA-Z_$][\\w$]*(?:\\(\\))?){0,6}");
    }
}
