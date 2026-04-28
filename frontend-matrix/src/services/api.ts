import axios from 'axios';

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
});

export const chipService = {
  // Busca o saldo atual de chips (Claro, Vivo, Tim)
  getEstoque: () => api.get('/estoque-chips'),
  
  // Atualiza o estoque quando chegam novos chips
  updateEstoque: (data: { claro: number; vivo: number; tim: number }) => 
    api.post('/update-estoque-chips', data),
    
  // Lista as solicitações geradas automaticamente por falta de chip
  getSolicitacoes: () => api.get('/solicitacoes-chips'),
};

export default api;