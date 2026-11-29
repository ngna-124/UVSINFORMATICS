const API_BASE = "https://ngna-judge-backend.onrender.com/api";
const TOKEN_KEY = "ngna_token";

let currentProblemId = 10001;
let problems = [];
let isSubmitting = false;

const templates = {
    cpp: `#include <iostream>
using namespace std;

int main() {
    long long a, b;
    cin >> a >> b;
    cout << a + b << endl;
    return 0;
}`,
    cpp20: `#include <iostream>
using namespace std;

int main() {
    long long a, b;
    cin >> a >> b;
    cout << a + b << endl;
    return 0;
}`,
    python: `a, b = map(int, input().split())
print(a + b)`,
    python3: `a, b = map(int, input().split())
print(a + b)`
};

// Token шалгах болон зочин токен автоматаар үүсгэх
function getToken() {
    let token = localStorage.getItem(TOKEN_KEY) || localStorage.getItem("token");
    if (!token) {
        token = "guest-token-12345";
        localStorage.setItem(TOKEN_KEY, token);
    }
    return token;
}

// API request helper
async function apiRequest(endpoint, options = {}) {
    const token = getToken();

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.error || data.message ||
            `API Error: ${response.status}`
        );
    }

    return data;
}

// Language mapping
function getLanguage() {
    const selected = document.getElementById("language").value;

    if (selected === "cpp" || selected === "cpp20") {
        return "cpp20";
    }

    if (selected === "python" || selected === "python3") {
        return "python3";
    }

    return selected;
}

// Default code
function setDefaultCode() {
    const language = document.getElementById("language").value;
    const editor = document.getElementById("code-editor");
    if (!editor) return;

    editor.value = templates[language] || templates.cpp;
}

// Status display
function setStatus(message, className = "waiting") {
    const status = document.getElementById("status");
    if (!status) return;

    status.textContent = message;
    status.className = className;
}

// Safe HTML output
function addResult(text, className = "") {
    const container = document.getElementById("test-results");
    if (!container) return;

    const p = document.createElement("p");
    p.textContent = text;
    if (className) p.className = className;

    container.appendChild(p);
}

// Load all problems
async function loadProblems() {
    try {
        const data = await apiRequest("/problems");

        problems = data.problems || [];

        if (problems.length === 0) {
            throw new Error("Бодлого олдсонгүй.");
        }

        renderProblemButtons();

        const defaultProblem = problems.find(
            p => Number(p.id) === 10001
        ) || problems[0];

        await loadProblem(defaultProblem.id);

    } catch (error) {
        console.error("Problem detail error:", error);
        setStatus("Бодлого татахад алдаа гарлаа: " + error.message, "wa");
    }
}

// Render problem navigation
function renderProblemButtons() {
    problems.forEach((problem, index) => {
        const button = document.getElementById(
            `btn-prob-${index + 1}`
        );

        if (!button) return;

        button.textContent = `${problem.id} - ${problem.title}`;
        button.onclick = () => loadProblem(problem.id);
    });
}

// Load a single problem
async function loadProblem(id) {
    if (isSubmitting) return;

    currentProblemId = Number(id);

    try {
        const data = await apiRequest(`/problems/${id}`);

        document.getElementById("prob-title").textContent =
            data.title || "Untitled";

        document.getElementById("prob-diff").textContent =
            data.difficulty || "";

        document.getElementById("prob-desc").textContent =
            data.description || "";

        document.getElementById("prob-input-desc").textContent =
            data.input_description || data.inputDesc || "";

        document.getElementById("prob-output-desc").textContent =
            data.output_description || data.outputDesc || "";

        const samples = data.samples || [];

        document.getElementById("sample-in").textContent =
            samples.map(s => s.input).join("\n\n");

        document.getElementById("sample-out").textContent =
            samples.map(s => s.expected_output).join("\n\n");

        // Update navigation styles
        problems.forEach((problem, index) => {
            const button = document.getElementById(
                `btn-prob-${index + 1}`
            );

            if (!button) return;

            const active = Number(problem.id) === currentProblemId;

            button.style.borderColor = active
                ? "#38bdf8" : "#334155";

            button.style.color = active
                ? "#38bdf8" : "#94a3b8";
        });

        setDefaultCode();

        setStatus("Хүлээгдэж байна...", "waiting");

        const resultsContainer = document.getElementById("test-results");
        if (resultsContainer) {
            resultsContainer.innerHTML = "";
        }

        addResult("Кодоо бичээд Илгээх товчийг дарна уу.");

    } catch (error) {
        console.error("Problem detail error:", error);
        setStatus("Бодлого татахад алдаа гарлаа", "wa");
    }
}

// Display final judge result
function displaySubmission(submission) {
    const results = document.getElementById("test-results");
    if (!results) return;

    results.innerHTML = "";

    const status = String(
        submission.status ||
        submission.result?.status ||
        "RE"
    ).toUpperCase();

    const statusMessages = {
        AC: ["Accepted", "ac"],
        WA: ["Wrong Answer", "wa"],
        TLE: ["Time Limit Exceeded", "wa"],
        MLE: ["Memory Limit Exceeded", "wa"],
        RE: ["Runtime Error", "wa"],
        CE: ["Compilation Error", "wa"],
        PENDING: ["Шалгаж байна...", "waiting"]
    };

    const display = statusMessages[status] || [status, "wa"];

    setStatus(
        `${display[0]} (${status})`,
        display[1]
    );

    addResult(
        `Submission ID: ${submission.id ?? "Unknown"}`
    );

    if (submission.passed_testcases !== undefined) {
        addResult(
            `Passed: ${submission.passed_testcases} / ${submission.total_testcases ?? "?"}`
        );
    }

    if (submission.execution_time != null) {
        addResult(
            `Execution time: ${submission.execution_time}s`
        );
    }

    if (submission.memory_used != null) {
        addResult(
            `Memory used: ${submission.memory_used} MB`
        );
    }

    // Individual testcase results
    const testcaseResults = submission.results || submission.result?.results || [];

    testcaseResults.forEach((test, index) => {
        const testStatus = String(
            test.status || "Unknown"
        ).toUpperCase();

        const className = testStatus === "AC" ||
            testStatus === "PASSED"
            ? "ac" : "wa";

        addResult(
            `Test #${index + 1}: ${testStatus} (Time: ${test.time || 0}s, Memory: ${test.memory_used || 0}MB)`,
            className
        );
    });

    if (submission.message) {
        addResult(submission.message);
    }
}

// Fetch submission detail
async function getSubmission(id) {
    const data = await apiRequest(`/submissions/${id}`);
    return data.submission || data;
}

// Wait for judging if backend returns Pending
async function waitForResult(id) {
    const maxAttempts = 30;

    for (let i = 0; i < maxAttempts; i++) {
        const submission = await getSubmission(id);

        const status = String(
            submission.status || "PENDING"
        ).toUpperCase();

        if (status !== "PENDING" &&
            status !== "PROCESSING") {
            return submission;
        }

        setStatus(
            `Шалгаж байна... (${i + 1}/${maxAttempts})`,
            "waiting"
        );

        await new Promise(resolve =>
            setTimeout(resolve, 1000)
        );
    }

    throw new Error("Шалгалтын хугацаа хэтэрлээ.");
}

// Submit code to NGNA backend
async function submitCode() {
    if (isSubmitting) return;

    const code = document.getElementById("code-editor").value;
    const language = getLanguage();

    if (!code.trim()) {
        alert("Кодоо бичнэ үү!");
        return;
    }

    const btn = document.getElementById("submit-btn");

    isSubmitting = true;
    if (btn) btn.disabled = true;

    setStatus("NGNA Judge Engine шалгаж байна...", "waiting");

    const results = document.getElementById("test-results");
    if (results) results.innerHTML = "";

    addResult("Код backend руу илгээгдлээ...");

    try {
        const response = await apiRequest("/submissions", {
            method: "POST",
            body: JSON.stringify({
                problem_id: currentProblemId,
                source_code: code,
                language: language
            })
        });

        let submission = response.submission || response;

        if (!submission.id) {
            throw new Error(
                "Backend submission ID буцаасангүй."
            );
        }

        addResult(
            `Submission #${submission.id} үүсгэлээ.`
        );

        let status = String(
            submission.status || "PENDING"
        ).toUpperCase();

        if (status === "PENDING" ||
            status === "PROCESSING") {
            submission = await waitForResult(submission.id);
        } else {
            try {
                submission = await getSubmission(submission.id);
            } catch (detailError) {
                console.warn(
                    "Submission detail unavailable:",
                    detailError
                );
            }
        }

        displaySubmission(submission);

    } catch (error) {
        console.error("Submission error:", error);

        setStatus("Илгээхэд алдаа гарлаа", "wa");
        addResult(error.message, "wa");

    } finally {
        isSubmitting = false;
        if (btn) btn.disabled = false;
    }
}

// Initialize application
window.addEventListener("DOMContentLoaded", async () => {
    // Зочин токен автоматаар үүсгэх
    if (!localStorage.getItem(TOKEN_KEY) && !localStorage.getItem("token")) {
        localStorage.setItem(TOKEN_KEY, "guest-token-12345");
    }

    const languageSelect = document.getElementById("language");
    if (languageSelect) {
        languageSelect.addEventListener(
            "change",
            setDefaultCode
        );
    }

    const submitBtn = document.getElementById("submit-btn");
    if (submitBtn) {
        submitBtn.addEventListener("click", submitCode);
    }

    await loadProblems();
});
