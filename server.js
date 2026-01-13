const express = require('express');
const path = require('path');

const app = express();
const PORT = 3001;

// Serve static files (html)
app.use(express.static(path.join(__dirname, '../Frontend/pages')));

// Serve static files (CSS)
app.use(express.static(path.join(__dirname, '../Frontend')));


app.use('/backend', express.static(path.join(__dirname, '../Backend')));


// Route to serve the landing page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../Frontend/pages/landingpage.html'));
});

// app.get('/welcome', (req, res) => {
//     res.sendFile(path.join(__dirname, '../Frontend/pages/welcome.html'));
// });

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
//peanut shiver sand eight pride proud nurse treat alley opinion couple lake
//isolate example decorate double math captain print vessel derive tuition doctor fire