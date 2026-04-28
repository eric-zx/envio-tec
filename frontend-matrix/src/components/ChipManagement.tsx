import { useEffect, useState } from 'react';
// Ajustado para subir apenas um nível, já que o arquivo está em src/components
import api from '../services/api'; 

export const ChipManagement = () => {
  const [estoque, setEstoque] = useState({ claro: 0, vivo: 0, tim: 0 });
  const [solicitacoes, setSolicitacoes] = useState<any[]>([]);

  // Tabela de Padrões baseada na sua imagem
  const padroesEstado = [
    { uf: 'RO', operadoras: 'CLARO / VIVO' },
    { uf: 'AL', operadoras: 'CLARO / TIM' },
    { uf: 'DF', operadoras: 'CLARO / VIVO' },
    { uf: 'TO', operadoras: 'CLARO / VIVO' },
    { uf: 'AP', operadoras: 'CLARO / VIVO' },
    { uf: 'PB', operadoras: 'CLARO / TIM' },
  ];

  const carregarDados = async () => {
    try {
      // Ajuste os nomes das rotas conforme seu backend
      const resEstoque = await api.get('/subitens-data'); 
      if (resEstoque.data) {
          setEstoque({
              claro: resEstoque.data.chips_claro || 0,
              vivo: resEstoque.data.chips_vivo || 0,
              tim: resEstoque.data.chips_tim || 0
          });
      }
    } catch (error) {
      console.error("Erro ao carregar dados de chips:", error);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  return (
    <div style={{ padding: '0px', color: 'white' }}>
      <h3 style={{ color: '#60a5fa', fontSize: '18px', marginBottom: '15px' }}>ESTOQUE M2M (CHIPS)</h3>
      
      <div style={{ display: 'flex', gap: '15px', marginBottom: '30px' }}>
        <div style={{ background: '#e74c3c', padding: '15px', borderRadius: '8px', flex: 1, textAlign: 'center' }}>
          <strong>CLARO:</strong> {estoque.claro}
        </div>
        <div style={{ background: '#9b59b6', padding: '15px', borderRadius: '8px', flex: 1, textAlign: 'center' }}>
          <strong>VIVO:</strong> {estoque.vivo}
        </div>
        <div style={{ background: '#3498db', padding: '15px', borderRadius: '8px', flex: 1, textAlign: 'center' }}>
          <strong>TIM:</strong> {estoque.tim}
        </div>
      </div>

      <h3 style={{ color: '#60a5fa', fontSize: '16px', marginBottom: '10px' }}>PADRÃO DE OPERADORAS POR ESTADO</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', overflow: 'hidden' }}>
        <thead>
          <tr style={{ background: '#f1f100', color: '#000' }}>
            <th style={{ padding: '10px', textAlign: 'left' }}>ESTADO</th>
            <th style={{ padding: '10px', textAlign: 'left' }}>OPERADORAS ACEITAS</th>
          </tr>
        </thead>
        <tbody>
          {padroesEstado.map((item) => (
            <tr key={item.uf} style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <td style={{ padding: '10px', fontWeight: 'bold' }}>{item.uf}</td>
              <td style={{ padding: '10px' }}>{item.operadoras}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};