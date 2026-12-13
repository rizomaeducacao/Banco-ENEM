// Em hospedagem estática, defina aqui a URL pública da API.
// Para portal e API no mesmo servidor, use "./v2".
export const API_BASE = "https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2";
export const MCP_URL = new URL(API_BASE.replace(/\/$/,"").replace(/\/v2$/,"/mcp"),location.href).href;
export const API_URL = new URL(API_BASE.replace(/\/$/,"")+"/",location.href).href;
