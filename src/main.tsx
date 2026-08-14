import ReactDOM from "react-dom/client";
import App from "./app/App";

// Sem StrictMode: o double-invoke de efeitos em dev conflita com efeitos que
// disparam processos nativos reais (mpv) - montar/desmontar duas vezes de
// propósito gerava dois processos de mpv em corrida.
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <App />,
);
