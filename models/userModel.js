const mongoose = require('mongoose')

mongoose.connect('mongodb://127.0.0.1:27017/useDatabase')
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.log("MongoDB connection error:", err));

let userSchema = mongoose.Schema({
    username:String,
    name:String,
    email:String,
    age:Number,
    password:String,
    posts:[
        {
            type: mongoose.Schema.Types.ObjectId,
            ref:'post'
        }
    ]
})

let user = mongoose.model('user',userSchema)

module.exports = user