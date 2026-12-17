import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/raleway';
import './index.css';
import App from './App';
import { ModelProvider } from './state/store';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ModelProvider>
      <App />
    </ModelProvider>
  </StrictMode>,
);
