const senderAddress = sessionStorage.getItem("walletAddress"); // Retrieve sender's address from sessionStorage

async function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("walletDB", 1);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;

            if (!db.objectStoreNames.contains("wallet")) {
                db.createObjectStore("wallet", { keyPath: "id" });
            }

            if (!db.objectStoreNames.contains("transactions")) {
                db.createObjectStore("transactions", { keyPath: "txHash" });
            }
        };

        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(new Error("Failed to open IndexedDB: " + event.target.error));
    });
}

async function getEncryptedPrivateKey() {
    try {
        const db = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction("wallet", "readonly");
            const store = transaction.objectStore("wallet");
            const request = store.get("encryptedKey");

            request.onsuccess = () => {
                if (request.result) {
                    resolve(request.result);
                } else {
                    reject(new Error("No encrypted private key found."));
                }
            };

            request.onerror = () => reject(new Error("Error retrieving encrypted private key: " + request.error));
        });
    } catch (error) {
        console.error("getEncryptedPrivateKey error:", error);
        return null;
    }
}

async function decryptPrivateKey(encryptedData, password) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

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
        ["decrypt"]
    );

    const encryptedBytes = Uint8Array.from(atob(encryptedData.encryptedPrivateKey), c => c.charCodeAt(0));
    const ivBytes = Uint8Array.from(atob(encryptedData.iv), c => c.charCodeAt(0));

    try {
        const decrypted = await window.crypto.subtle.decrypt(
            { name: "AES-GCM", iv: ivBytes },
            key,
            encryptedBytes
        );

        return decoder.decode(decrypted);
    } catch (error) {
        console.error("Decryption failed:", error);
        return null;
    }
}

async function sendTransaction(event) {
    event.preventDefault(); // Prevent default form submission

    try {
        const password = document.getElementById("walletPassword").value.trim();
        if (!password) {
            alert("⚠️ Please enter your wallet password!");
            return;
        }

        const encryptedData = await getEncryptedPrivateKey();
        if (!encryptedData) {
            alert("⚠️ No encrypted key found. Create a wallet first!");
            return;
        }

        const senderPrivateKey = await decryptPrivateKey(encryptedData, password);
        if (!senderPrivateKey) {
            alert("❌ Incorrect password");
            return;
        }

        const provider = new ethers.providers.JsonRpcProvider("http://127.0.0.1:8545");
        const senderWallet = new ethers.Wallet(senderPrivateKey, provider);

        const receiver = document.getElementById("receiverAddress").value.trim();
        const amountInput = document.getElementById("ethAmount").value;
        const amountInEther = parseFloat(amountInput);
        const gasFee = 21000;

        if (!ethers.utils.isAddress(receiver)) {
            updateUI("⚠️ Invalid Ethereum address!", false);
            return;
        }

        if (isNaN(amountInEther) || amountInEther <= 0) {
            updateUI("⚠️ Enter a valid ETH amount!", false);
            return;
        }

        updateUI("Sending transaction...", true);

        const tx = await senderWallet.sendTransaction({
            to: receiver,
            value: ethers.utils.parseEther(amountInEther.toString()),
            gasLimit: gasFee,
        });

        console.log("Transaction sent! Hash:", tx.hash);
        updateUI(`Transaction sent! Waiting for confirmation...`, true);

        const receipt = await tx.wait();

        if (receipt.status === 1) {
            console.log("Transaction confirmed in block:", receipt.blockNumber);
            updateUI(`✅ Transaction confirmed! Block: ${receipt.blockNumber}`, false);
        } else {
            console.log("Transaction failed!");
            updateUI("❌ Transaction failed!", false);
        }
    } catch (error) {
        console.error("Transaction failed!", error);
        const errorMsg = error.reason || error.message;
        updateUI(`⚠️ Error: ${errorMsg}`, false);
    }
}

function updateUI(message, isLoading) {
    const statusDiv = document.getElementById("status");
    const spinner = document.getElementById("spinner");

    statusDiv.innerText = message;
    spinner.style.display = isLoading ? "block" : "none";
}

function displayWalletAddress() {
    const addressElement = document.getElementById("receiveAddress");
    const walletAddress = sessionStorage.getItem("walletAddress");

    if (walletAddress) {
        if (walletAddress.length >= 42) {
            const firstPart = walletAddress.substring(0, 20);
            const secondPart = walletAddress.substring(20, 42);
            addressElement.innerHTML = `${firstPart}<br>${secondPart}`;
        } else {
            addressElement.innerText = "Invalid address";
        }
    } else {
        addressElement.innerText = "No wallet address found";
    }
}

// Note: Removed DOMContentLoaded listeners since they're handled in dashboard.js


