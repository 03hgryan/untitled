import express from "express";
import type { Request, Response } from "express";
import cors from "cors";

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.send("Hello, World!");
});

app.post("/api/post", async (req: Request, res: Response) => {
  console.log(req.body);

  const newUser = await prisma.user.create({
    data: {
      name: req.body.text,
    },
  });
  console.log("New user created:", newUser);
  res.send({ message: "Data received successfully" });
});

app.get("/api/get", async (req: Request, res: Response) => {
  const users = await prisma.user.findMany();
  res.send(users);
});

app.delete("/api/delete/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const user = await prisma.user.delete({
      where: { id: String(id) },
    });
    console.log("User deleted:", user);
    res.send({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Error deleting user:", error);
    res.status(500).send({ error: "Failed to delete user" });
  }
});

app.put("/api/edit/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name } = req.body;

  try {
    const user = await prisma.user.update({
      where: { id: String(id) },
      data: { name },
    });
    console.log("User edited:", user);
    res.send(user);
  } catch (error) {
    console.error("Error editing user:", error);
    res.status(500).send({ error: "Failed to edit user" });
  }
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
