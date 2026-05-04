const express = require('express')
const app = express();
const db = require('./db');
require('dotenv').config();

const bodyParser = require('body-parser'); 
app.use(bodyParser.json()); // req.body
app.use(express.static('public'));
const PORT = process.env.PORT || 3000;

// Import the router files
const userRoutes = require('./routes/userroutes');
const candidateRoutes = require('./routes/candidateroutes');

// Use the routers
app.use('/user', userRoutes);
app.use('/candidate', candidateRoutes);


app.listen(PORT, ()=>{
    console.log(`listening on port ${PORT}`);
})
