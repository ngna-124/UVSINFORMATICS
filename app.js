let currentTests = [];

const templates = {
    cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    long long a, b;\n    if (cin >> a >> b) {\n        cout << a + b << endl;\n    }\n    return 0;\n}`,
    python: `a, b = map(int, input().split())\nprint(a + b)`
};

function setDefaultCode() {
    const lang = document.getElementById('language').value;
    document.getElementById('code-editor').value = templates[lang];
}

window.onload = async () => {
    setDefaultCode();
    try {
        const infoRes = await fetch('problems/problem-1/info.json');
        const info = await infoRes.json();

        document.getElementById('prob-title').innerText = info.title;
        document.getElementById('prob-diff').innerText = info.difficulty;
        document.getElementById('prob-desc').innerText = info.description;
        document.getElementById('prob-input-desc').innerText = info.inputDesc;
        document.getElementById('prob-output-desc').innerText = info.outputDesc;
        document.getElementById('sample-in').innerText = info.sampleInput;
        document.getElementById('sample-out').innerText = info.sampleOutput;

        const testRes = await fetch('problems/problem-1/tests.json');
        currentTests = await testRes.json();
    } catch (error) {
        console.error("Бодлогын файл уншихад алдаа гарлаа:", error);
        document.getElementById('prob-title').innerText = "Алдаа: Бодлого олдсонгүй";
    }
};

async function runCode(language, code, input) {
    // CORS алдаанаас зайлсхийхийн тулд өөр public proxy эсвэл өөр endpoint ашиглах
    const apiUrl = "https://emkc.org/api/v2/piston/execute";
    
    const langConfig = {
        cpp: { language: "c++", version: "10.2.0" },
        python: { language: "python", version: "3.10.0" }
    };

    const response = await fetch(apiUrl, {
        method: "POST",
        headers: { 
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            language: langConfig[language].language,
            version: langConfig[language].version,
            files: [{ content: code }],
        }),
        stdin: input
    });

    if (!response.ok) {
        throw new Error("API сервертэй холбогдож чадсангүй.");
    }

    return await response.json();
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
                resultsEl.innerHTML = `<pre style="color: #ef4444;">${res.compile.stderr}</pre>`;
                btn.disabled = false;
                return;
            }

            if (res.run.code !== 0) {
                statusEl.innerText = `Runtime Error (Тест #${i + 1})`;
                statusEl.className = "wa";
                resultsEl.innerHTML = `<pre style="color: #ef4444;">${res.run.stderr}</pre>`;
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
            statusEl.innerText = "Сүлжээний алдаа (CORS/Network Error)";
            statusEl.className = "wa";
            resultsEl.innerHTML = `<p style="color: #ef4444;">GitHub Pages (HTTPS) дээрээс гаднын HTTP/API рүү хандахад хөтөч хориг тавьж байна. Үүнийг шийдэхийн тулд backend сервер эсвэл өөрийн Judge0 сервер рүү холбох шаардлагатай.</p>`;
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

    btn.disabled/disabled = false;
    btn.disabled = false;
}
