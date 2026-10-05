import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/base.css';
import './styles/ide.css';
import './styles/pagina.css';
import './styles/cenas.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
