import { ChatGroq } from "@langchain/groq";

import dotenv from "dotenv";
dotenv.config();

const llm = new ChatGroq({
    model: "openai/gpt-oss-120b",
    temperature:0,
    apiKey : process.env.GROQ_API_KEY
})


let getLLMRes = async (prompt)=>{
    const aiMsg = await llm.invoke(prompt);
    return aiMsg.content;
}

let prompt="What is capital of India";

let response = await getLLMRes(prompt);

console.log(response);
