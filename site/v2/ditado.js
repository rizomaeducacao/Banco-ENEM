// O navegador controla a transcrição e o pedido de permissão.
// A página recebe o texto e nunca abre o microfone sem um clique.
export function prepararDitado(campo,botao,estado,aoMudar,Motor=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition){
 let rec=null;
 const alternativa="Escreva ou use o microfone do teclado do celular.";
 const ajuda="Ao ditar, o navegador pode enviar áudio ao serviço de voz. Evite nomes e dados de alunos.";
 function finalizar(msg){
  rec=null;botao.setAttribute("aria-pressed","false");botao.textContent="Ditar";campo.readOnly=false;estado.textContent=msg
 }
 if(!Motor||globalThis.isSecureContext===false){
  botao.hidden=true;estado.textContent="Ditado indisponível neste navegador. "+alternativa;return ()=>{}
 }
 finalizar(ajuda);
 function parar(abortar=false){
  const atual=rec;if(!atual)return;
  if(abortar)finalizar(ajuda);
  try{abortar?atual.abort():atual.stop()}catch{if(!abortar)finalizar(alternativa)}
 }
 botao.onclick=()=>{
  if(rec){parar();return}
  try{
   const voz=new Motor();rec=voz;
   const prefixo=campo.value.trim();
   voz.lang="pt-BR";voz.interimResults=true;voz.continuous=true;
   voz.onresult=e=>{
    if(rec!==voz)return;
    const texto=Array.from(e.results,parte=>parte[0].transcript.trim()).join(" ");
    campo.value=[prefixo,texto].filter(Boolean).join(" ").slice(0,campo.maxLength>0?campo.maxLength:undefined);
    aoMudar()
   };
   voz.onerror=e=>{
    if(rec!==voz)return;
    const msg=({"not-allowed":"Acesso ao microfone negado.","service-not-allowed":"O serviço de voz está bloqueado.","audio-capture":"Microfone indisponível.","no-speech":"Nenhuma fala detectada.",network:"Falha no serviço de voz."})[e.error]||"Ditado interrompido.";
    finalizar(msg+" "+alternativa)
   };
   voz.onend=()=>{if(rec===voz)finalizar(campo.value===prefixo?"Nenhuma fala detectada. "+alternativa:"Confira a transcrição. Você pode editar ou continuar ditando.")};
   campo.readOnly=true;botao.textContent="Parar ditado";botao.setAttribute("aria-pressed","true");
   estado.textContent="Ouvindo em português… Clique em Parar ditado quando terminar.";voz.start()
  }catch{finalizar("Não foi possível iniciar o ditado. "+alternativa)}
 };
 const abortar=()=>parar(true);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)abortar()});
 window.addEventListener("pagehide",abortar);
 return abortar
}
