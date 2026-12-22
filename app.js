import express from "express"
import dotenv from "dotenv"
import cors from "cors"
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import { dbConnect } from "./db/dbConnect.js"
import orderRoute from "./routers/orderRouter.js";
import adminRoutes from "./routers/productRoutes.js"
import userRoutes from "./routers/userRoutes.js";
import enquiryRoutes from "./routers/enquiryRoutes.js";
import preOrderRoutes from "./routers/preOrderRoutes.js";
import customerRoutes from "./routers/customerRoutes.js";
import customerAuthRoutes from "./routers/customerAuthRouter.js";
import customerAccountRoutes from "./routers/customerAccountRouter.js";

dotenv.config();
const corsOptions = {
  origin: '*', // Replace with the origin(s) you want to allow
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  credentials: true,
  optionsSuccessStatus: 200, // Some legacy browsers choke on 204
};


// Enable CORS for all routes
const app = express()
app.use(cors(corsOptions))
app.use(morgan('tiny'))

let dburl = process.env.DBURL
let dbname = process.env.DBNAME
const port = process.env.PORT

// Warm DB connection in background on startup, and ensure serverless invocations await it cleanly
dbConnect(dburl, dbname).catch(() => {});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json())
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use(async (req, res, next) => {
  try {
    await dbConnect(dburl, dbname);
    next();
  } catch (err) {
    res.status(503).json({
      success: false,
      message: "Database connection unavailable. Please try again shortly.",
    });
  }
});

 
app.use('/client', enquiryRoutes)
app.use("/order", orderRoute)
app.use("/product", adminRoutes)
app.use('/user', userRoutes)
app.use('/pre', preOrderRoutes)
app.use('/customer', customerRoutes)

// Dedicated customer authentication and account APIs
app.use('/api/user-auth', customerAuthRoutes)
app.use('/user-auth', customerAuthRoutes)
app.use('/api/user', customerAccountRoutes)

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`server started at port number  ${port}`)
  })
}

export default app;