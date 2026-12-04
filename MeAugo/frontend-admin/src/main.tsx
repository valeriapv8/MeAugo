import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from './app';
import './estilos.css';

const cliente = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 20_000 } },
});
createRoot(document.getElementById('root')!).render(
  <React.StrictMode><QueryClientProvider client={cliente}><BrowserRouter basename={import.meta.env.BASE_URL}><App /></BrowserRouter></QueryClientProvider></React.StrictMode>,
);
