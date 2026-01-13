async function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("walletDB", 1);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains("wallet")) {
                db.createObjectStore("wallet", { keyPath: "id" });
            }
        };

        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(new Error("Failed to open IndexedDB: " + event.target.error));
    });
}

async function encryptPrivateKey(privateKey, password) {
    const encoder = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
        "raw",
        encoder.encode(password),
        { name: "PBKDF2" },
        false,
        ["deriveKey"]
    );

    const key = await window.crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt: encoder.encode("wallet_salt"),
            iterations: 100000,
            hash: "SHA-256"
        },
        keyMaterial,
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt"]
    );

    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    const encrypted = await window.crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        encoder.encode(privateKey)
    );

    return {
        encryptedPrivateKey: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
        iv: btoa(String.fromCharCode(...iv))
    };
}

async function storeEncryptedPrivateKey(privateKey, password) {
    try {
        const encryptedData = await encryptPrivateKey(privateKey, password);
        const db = await openDatabase();
        const transaction = db.transaction("wallet", "readwrite");
        const store = transaction.objectStore("wallet");

        const dataToStore = {
            id: "encryptedKey",
            encryptedPrivateKey: encryptedData.encryptedPrivateKey,
            iv: encryptedData.iv
        };

        const request = store.put(dataToStore);

        return new Promise((resolve, reject) => {
            request.onsuccess = () => {
                console.log("Encrypted private key stored successfully.");
                resolve(true);
            };
            request.onerror = () => {
                console.error("Error storing encrypted private key:", request.error);
                reject(request.error);
            };
        });
    } catch (error) {
        console.error("Encryption or storage failed:", error);
        throw error;
    }
}

async function generateMnemonic() {
    try {
        const wallet = ethers.Wallet.createRandom();
        const mnemonicPhrase = wallet.mnemonic.phrase;
        const privateKey = wallet.privateKey;
        
        document.querySelector(".phrase-box p").innerText = mnemonicPhrase;

        sessionStorage.setItem("walletAddress", wallet.address);
        console.log("Wallet Address:", wallet.address);

        const password = sessionStorage.getItem("walletPassword");
        if (!password) {
            alert("Error: No password found! Go back and set a new password");
            return;
        }

        await storeEncryptedPrivateKey(privateKey, password);
        console.log("Private key successfully encrypted and stored.");
        
        const nextButton = document.querySelector(".next-btn");
        nextButton.classList.add("enabled");
        nextButton.disabled = false;

    } catch (error) {
        console.error("Error generating mnemonic:", error);
        document.querySelector(".phrase-box p").innerText = "Error generating mnemonic!";
        nextButton.disabled = true; // Ensure button remains disabled on error
    }
}

function clearPasswordAndNavigate() {
    sessionStorage.removeItem("walletPassword");
    window.location.href = "./dashboard.html";
}

// Event listeners
document.addEventListener("DOMContentLoaded", () => {
    const generateButton = document.querySelector(".generate-btn");
    const nextButton = document.querySelector(".next-btn");
    
    // Initially disable Next button and ensure consistent state
    nextButton.disabled = true;
    nextButton.classList.remove("enabled"); // Ensure no stale "enabled" class

    generateButton.addEventListener("click", generateMnemonic);
    nextButton.addEventListener("click", clearPasswordAndNavigate);
});