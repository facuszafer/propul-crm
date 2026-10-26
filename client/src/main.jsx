// Punto de entrada del frontend: monta <App /> en el div#root de index.html.
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './styles/tokens.css';
import './styles/base.css';
import './styles/vistas.css';
import './styles/dashboard.css';
import './styles/modal.css';
import './styles/drawer.css';
import './styles/adjuntos.css';
import './styles/agenda.css';
import './styles/pipeline.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
