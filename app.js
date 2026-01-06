const express = require("express");
const app = express();

const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const path = require("path");
const bcrypt = require("bcrypt"); //hashing

const userModel = require("./models/userModel");
const postModel = require("./models/post");
const { set } = require("mongoose");
const { log } = require("console");

app.set("view engine", "ejs");

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

const multiConfig = require("./utils/multerConfig");




app.get("/", (req, res) => {
  res.render("index");
});

app.get("/login", (req, res) => {
  res.render("loginPage");
});

app.get('/profile/upload',(req,res)=>{
  
  res.render('profileupload')
})
app.get('/test',async (req,res)=>{

  res.render('test')
})
app.post('/upload', isloggedIn, multiConfig.single('file'), async (req, res) => {
  try {
    console.log(req.file);
    
    let user = await userModel.findOneAndUpdate(
      
      {email: req.user.email}, // find wiht email
      {profilePic: req.file.filename}, // update profilePic field
      {new: true}
    );
    
    res.redirect("/profile");
  } catch(err) {
    console.log(err);
    res.status(500).send("Error updating profile picture");
  }
})

//likes route

app.get('/like/:id',isloggedIn,async (req,res)=>{

 let posts = await postModel.findOne({_id: req.params.id }).populate('user');


 //like and unlike logic

if(posts.likes.indexOf(req.user.userid) === -1){

    posts.likes.push(req.user.userid)
}
else{
    
    posts.likes.splice(posts.likes.indexOf(req.user.userid),1)
}

await posts.save();

res.redirect('/profile')


})
//edit route
app.get('/edit/:id',isloggedIn,async (req,res)=>{

 let posts = await postModel.findOne({_id: req.params.id }).populate('user');
  

res.render('edit',{posts})


})
app.post('/update/:id',isloggedIn,async (req,res)=>{

 let posts = await postModel.findOneAndUpdate({_id: req.params.id },{content:req.body.content}).populate('user');
  

res.redirect('/profile')

})

// protected route by middleware
app.get("/profile", isloggedIn, async (req, res) => {
  let user = await userModel.findOne({ email: req.user.email }).populate('posts');
//   console.log(user);

  res.render("profile", { user });
});

app.post("/post", isloggedIn, async (req, res) => { 

  let user = await userModel.findOne({ email: req.user.email });

  const { content } = req.body;

  let userPost = await postModel.create({
    user: user._id, 
    content: content,
  });


  user.posts.push(userPost._id);
  await user.save();

  res.redirect("/profile");

//   console.log(user);
});

app.post("/register", async (req, res) => {

  const { username, name, email, age, password } = req.body;

  if (!username || !name || !email || !age || !password) {

    return res.status(400).send("All fields are required!");
  }

  console.log("Checking email:", email);

  let user = await userModel.findOne({ email });

  console.log("User found:", user);

  if (user)
    return res.status(500).send("User with this email is already registered!");

  // hashing the password
  bcrypt.genSalt(10, (err, salt) => {
    if (err) {
      console.log("Salt error:", err);

      return res.status(500).send("Error generating salt: " + err.message);
    }
    console.log("Salt:", salt);

    bcrypt.hash(password, salt, async (err, hash) => {
      if (err) {
        console.log("Hash error:", err);
        return res.status(500).send("Error hashing password: " + err.message);
      }

      console.log("Hash:", hash);

      let userData = await userModel.create({
        username,
        name,
        email,
        age,
        password: hash, // Store hashed password
      });

      console.log("User created:", userData);

      let token = jwt.sign({ email: email, userid: userData._id }, "secretKey");
      res.cookie("token", token);
      res.send("Registration successful! You can now login.");
    });
  });
});

app.post("/login", async (req, res) => {

  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).send("All fields are required!");
  }

  console.log("Checking email:", email);

  // find the user which has the old data
  let user = await userModel.findOne({ email });

  if (!user) return res.status(500).send("User not found!");

  bcrypt.compare(password, user.password, (err, result) => {

    if (result) {
      let token = jwt.sign({ email: user.email, userid: user._id }, "secretKey");
      res.cookie("token", token);
      res.status(200).redirect("/profile");
    } else {
      res.redirect("/login");
    }
  });
});

app.get("/logout", (req, res) => {

  res.cookie("token", "");
  res.redirect("/");
});

// setting up the protected route

function isloggedIn(req, res, next) {

  let token = req.cookies.token;

  if (!token) {

    return res.status(401).send(" you must me logged in");
  }

  try {
    // varify token

    let data = jwt.verify(token, "secretKey");

    // attach user to data
    req.user = data; //now the  all the protected route can access this data

    // allow acces
    next();
  } catch (err) {

    res.status(403).send("invalid or expired token !");
  }
}

app.listen(3000, (err) => {
  console.log("server is Running up !");
});
