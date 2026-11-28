let currentTests = [];
let currentProblemId = 1;

const templates = {
    cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    long long n;\n    if (cin >> n) {\n        if (n % 2 == 0) cout << "Even" << endl;\n        else cout << "Odd" << endl;\n    }\n    return 0;\n}`,
    python: `n = int(input())\nprint("Even" if n % 2 == 0 else "Odd")`
};

function setDefaultCode() {
    const lang = document.getElementById('language').value;
    if (currentProblemId === 1) {
        if (lang === 'cpp') {
            document.getElementById('code-editor').value = `#include <iostream>\nusing namespace std;\n\nint main() {\n    long long a, b;\n    if (cin >> a >> b) {\n        cout << a + b << endl;\n    }\n    return 0;\n}`;
        } else {
            document.getElementById('code-editor').value = `a, b = map(int, input().split())\nprint(a + b)`;
        }
    } else {
        document.getElementById('code-editor').value = templates[lang];
    }
}

async function loadProblem(id) {
    currentProblemId = id;
    setDefaultCode();

    document.getElementById('btn-prob-1').style.borderColor = (id === 1) ? "#38bdf8" : "#334155";
    document.getElementById('btn-prob-1').style.color = (id === 1) ? "#38bdf8" : "#94a3b8";
    
    document.getElementById('btn-prob-2').style.borderColor = (id === 2) ? "#38bdf8" : "#334155";
    document.getElementById('btn-prob-2').style.color = (id === 2) ? "#38bdf8" : "#94a3b8";

    try {
        const infoRes = await fetch(`problems/problem-${id}/info.json`);
        const info = await infoRes.json();

        document.getElementById('prob-title').innerText = info.title;
        document.getElementById('prob-diff').innerText = info.difficulty;
        document.getElementById('prob-desc').innerText = info.description;
        document.getElementById('prob-input-desc').innerText = info.inputDesc;
        document.getElementById('prob-output-desc').innerText = info.outputDesc;
        document.getElementById('sample-in').innerText = info.sampleInput;
        document.getElementById('sample-out').innerText = info.sampleOutput;

        const testRes = await fetch(`problems/problem-${id}/tests.json`);
        currentTests = await testRes.json();
        
        document.getElementById('status').innerText = "Хүлээгдэж байна...";
        document.getElementById('status').className = "waiting";
        document.getElementById('test-results').innerHTML = `<p class="placeholder-text">Кодоо бичээд "Илгээх" товчийг дарна уу.</p>`;
    } catch (error) {
        console.error("Бодлогын файл уншихад алдаа гарлаа:", error);
    }
}

window.onload = async () => {
    await loadProblem(1);
};

// 100% үнэгүй, ямар ч түлхүүр шаардахгүй Wandbox API ашиглан код шалгах
async function runCode(language, code, input) {
    const compiler = (language === "cpp") ? "gcc-head" : "cpython-head";

    try {
        const response = await fetch("https://wandbox.org/api/compile.json", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                compiler: compiler,
                code: code,
                stdin: input
            })
        });

        const result = await response.json();

        if (result.compiler_error) {
            return {
                compile: { code: 1, stderr: result.compiler_error },
                run: { code: 1, stdout: "", stderr: "" }
            };
        }

        const exitCode = parseInt(result.status || "0");
        if (exitCode !== 0) {
            return {
                compile: { code: 0 },
                run: { 
                    code: exitCode, 
                    stdout: result.program_output || "", 
                    stderr: result.program_error || "Runtime Error" 
                }
            };
        }

        return {
            compile: { code: 0 },
            run: { 
                code: 0, 
                stdout: result.program_output || "", 
                stderr: "" 
            }
        };

    } catch (err) {
        return {
            compile: { code: 1, stderr: "Сервертэй холбогдоход алдаа гарлаа: " + err.toString() },
            run: { code: 1, stdout: "", stderr: "" }
        };
    }
}

async function submitCode() {
    const code = document.getElementById('code-editor').value;
    const language = document.getElementById('language').value;
    const statusEl = document.getElementById('status');
    const resultsEl = document.getElementById('test-results');
    const btn = document.getElementById('submit-btn');

    if (!code.trim()) return alert("Кодоо бичнэ үү!");

    btn.disabled = true;
    statusEl.innerText = "Шалгаж байна (Running)...";
    statusEl.className = "waiting";
    resultsEl.innerHTML = `<p class="placeholder-text">Тестүүдийг шалгаж байна...</p>`;

    let allPassed = true;

    for (let i = 0; i < currentTests.length; i++) {
        const test = currentTests[i];
        try {
            const res = await runCode(language, code, test.input);

            if (res.compile && res.compile.code !== 0) {
                statusEl.innerText = "Compilation Error (Компайлын алдаа)";
                statusEl.className = "wa";
                resultsEl.innerHTML = `<pre style="color: #ef4444; white-space: pre-wrap;">${res.compile.stderr}</pre>`;
                btn.disabled = false;
                return;
            }

            if (res.run.code !== 0) {
                statusEl.innerText = `Runtime Error (Тест #${i + 1})`;
                statusEl.className = "wa";
                resultsEl.innerHTML = `<pre style="color: #ef4444; white-space: pre-wrap;">${res.run.stderr}</pre>`;
                btn.disabled = false;
                return;
            }

            const actualOutput = res.run.stdout.trim();
            const expectedOutput = test.output.trim();

            if (i === 0) resultsEl.innerHTML = "";

            if (actualOutput === expectedOutput) {
                resultsEl.innerHTML += `<p class="ac">✔ Тест #${i + 1}: Зөв (Accepted)</p>`;
            } else {
                resultsEl.innerHTML += `<p class="wa">✘ Тест #${i + 1}: Буруу (Wrong Answer)</p>`;
                resultsEl.innerHTML += `<p style="font-size: 12px; color: #94a3b8; margin-bottom: 6px;">Оролт: <code>${test.input}</code> | Таны гаралт: <code>${actualOutput}</code> | Зөв гаралт: <code>${expectedOutput}</code></p>`;
                allPassed = false;
                break;
            }
        } catch (err) {
            statusEl.innerText = "Алдаа гарлаа";
            statusEl.className = "wa";
            resultsEl.innerHTML = `<p style="color: #ef4444;">${err.message}</p>`;
            btn.disabled = false;
            return;
        }
    }

    if (allPassed) {
        statusEl.innerText = "Accepted (Бүх тест амжилттай!)";
        statusEl.className = "ac";
    } else {
        statusEl.innerText = "Wrong Answer (Буруу хариу)";
        statusEl.className = "wa";
    }

    btn.disabled = false;
}
