import { useState, useEffect, useRef } from 'react';
import { InventoryManagementWrapper } from './InventoryManagement.styled';
import api from '../../services/api';
import { ChipManagement } from '../ChipManagement';

const ESTADOS_CHIPS = ['DF', 'RO', 'PB', 'AP', 'TO', 'AL'];
const TAMANHOS_DISPONIVEIS = Array.from({ length: 17 }, (_, i) => `${i + 17}cm`);

const OPERADORAS_POR_ESTADO: Record<string, string[]> = {
  'DF': ['CLARO', 'VIVO'],
  'RO': ['CLARO', 'VIVO'],
  'PB': ['CLARO', 'TIM'],
  'AP': ['CLARO', 'TIM'],
  'TO': ['CLARO', 'VIVO'],
  'AL': ['CLARO', 'TIM']
};

const initialEnvioFinalState = ESTADOS_CHIPS.reduce((acc, est) => ({
  ...acc, 
  [est]: { tz: '0', fontes: '0', travas: '0', dpp: '0', temCinta: false, cintasPorTamanho: {} }
}), {});

const InventoryManagement = () => {
  const [activeTab, setActiveTab] = useState('criar');
  const [loading, setLoading] = useState(false);
  const [historicoChips, setHistoricoChips] = useState<any[]>([]);
  const [historicoFinal, setHistoricoFinal] = useState<any[]>([]);
  const [viewHistorico, setViewHistorico] = useState<'previsao' | 'final'>('previsao');
  const [searchDate, setSearchDate] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const today = new Date().toISOString().split('T')[0];
  
  const [estoqueGeral, setEstoqueGeral] = useState({ 
    travas: 0, fontes: 0, chips_claro: 0, chips_vivo: 0, chips_tim: 0, 
    data_atualizacao: today, observacoes: '' 
  });

  const [envioChips, setEnvioChips] = useState<any>({ 
    id: null, 
    data: today, 
    valores: ESTADOS_CHIPS.reduce((acc, est) => ({ ...acc, [est]: '' }), {}) 
  });
  
  const [dataGeralEnvio, setDataGeralEnvio] = useState(today);
  const [envioFinal, setEnvioFinal] = useState<any>(initialEnvioFinalState);
  const [idEdicaoFinal, setIdEdicaoFinal] = useState<number | null>(null);
  const [faltaEstoque, setFaltaEstoque] = useState<{claro: number, vivo: number, tim: number} | null>(null);

  const formatarDataBR = (dataISO: string) => {
    if (!dataISO) return '';
    const [ano, mes, dia] = dataISO.split('-');
    return `${dia}/${mes}/${ano}`;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resizeCanvas = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789X*+-<>'.split('');
    const fontSize = 14; 
    const columns = canvas.width / fontSize;
    const drops: number[] = Array.from({ length: Math.floor(columns) }, () => Math.random() * -100);
    const draw = () => {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.15)'; 
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = fontSize + 'px monospace';
      for (let i = 0; i < drops.length; i++) {
        const text = chars[Math.floor(Math.random() * chars.length)];
        ctx.shadowBlur = 8; ctx.shadowColor = '#00ff00'; ctx.fillStyle = '#00ff00'; 
        if (Math.random() > 0.98) ctx.fillStyle = '#fff';
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);
        if (drops[i] * fontSize > canvas.height && Math.random() > 0.985) drops[i] = 0;
        drops[i]++;
      }
      ctx.shadowBlur = 0;
    };
    const interval = setInterval(draw, 30);
    return () => { clearInterval(interval); window.removeEventListener('resize', resizeCanvas); };
  }, []);

  useEffect(() => { fetchHistorico(); fetchEstoque(); fetchHistoricoFinal(); }, []);
  
  const fetchHistorico = async () => { try { const res = await api.get('/inventory-data'); setHistoricoChips(res.data || []); } catch(e) { console.error(e); } };
  const fetchHistoricoFinal = async () => { try { const res = await api.get('/historico-envio-final'); setHistoricoFinal(res.data || []); } catch(e) { console.error(e); } };
  const fetchEstoque = async () => { try { const res = await api.get('/subitens-data'); if (res.data) setEstoqueGeral(res.data); } catch(e) { console.error(e); } };
  
  const handleLogout = () => { if (window.confirm("Deseja realmente sair?")) window.location.href = '/'; };

  const handleEditPrevisao = (item: any) => { setEnvioChips(item); setActiveTab('criar'); };

  const handleEditFinal = (item: any) => {
    setDataGeralEnvio(item.data_geral);
    const estadosDoItem = item.estados || {};
    const estadosCompletos: any = {};
    ESTADOS_CHIPS.forEach(est => {
      if (estadosDoItem[est]) {
        estadosCompletos[est] = { ...estadosDoItem[est], cintasPorTamanho: estadosDoItem[est].cintasPorTamanho || {} };
      } else {
        estadosCompletos[est] = { tz: '0', fontes: '0', travas: '0', dpp: '0', temCinta: false, cintasPorTamanho: {} };
      }
    });
    setEnvioFinal(estadosCompletos);
    setIdEdicaoFinal(item.id);
    setActiveTab('envio-final');
  };

  const gerarRelatorioTXT = (item: any) => {
    const dataFormatada = formatarDataBR(item.data || item.data_geral);
    let conteudo = `========= PEDIDO DE TORNOZELEIRA =========\n`;
    conteudo += `DATA DO ENVIO: ${dataFormatada}\n`;
    conteudo += `======================================\n\n`;

    if (item.estados) {
      Object.entries(item.estados).forEach(([estado, dados]: [string, any]) => {
        conteudo += `*[ ESTADO: ${estado} ]*\n`;
        if (Number(dados.tz) > 0) conteudo += `- Tornozeleiras: ${dados.tz}\n`;
        if (Number(dados.fontes) > 0) conteudo += `- Fontes: ${dados.fontes}\n`;
        if (Number(dados.travas) > 0) conteudo += `- Travas: ${dados.travas}\n`;
        if (Number(dados.dpp) > 0) conteudo += `- DPP: ${dados.dpp}\n`;
        const temCintasPreenchidas = dados.temCinta && dados.cintasPorTamanho && Object.values(dados.cintasPorTamanho).some(qtd => Number(qtd) > 0);
        if (temCintasPreenchidas) {
          conteudo += `- Cintas:\n`;
          Object.entries(dados.cintasPorTamanho).forEach(([tam, qtd]) => {
            if (Number(qtd) > 0) conteudo += `   • ${tam}: ${qtd}\n`;
          });
        } else {
          conteudo += `- Cintas: Não enviar\n`;
        }
        conteudo += `--------------------------------------\n`;
      });
    } else {
      Object.entries(item.valores).forEach(([estado, qtd]) => {
        if (Number(qtd) > 0) conteudo += `*${estado}:* ${qtd} Tzs\n`;
      });
    }
    conteudo += `\nGerado em: ${new Date().toLocaleString('pt-BR')}`;
    const blob = new Blob([conteudo], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio_${item.data || item.data_geral}.txt`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const gerarRelatorioFaltaChips = () => {
    if (!faltaEstoque) return;
    let conteudo = `========= SOLICITAÇÃO DE CHIPS (FALTA NA PREVISÃO) =========\n`;
    conteudo += `DATA: ${formatarDataBR(today)}\n`;
    conteudo += `================================================\n\n`;
    if (faltaEstoque.claro > 0) conteudo += `CLARO: Solicitar ${faltaEstoque.claro} chips\n`;
    if (faltaEstoque.vivo > 0) conteudo += `VIVO: Solicitar ${faltaEstoque.vivo} chips\n`;
    if (faltaEstoque.tim > 0) conteudo += `TIM: Solicitar ${faltaEstoque.tim} chips\n`;
    conteudo += `\nEste relatório auxilia na reposição do estoque para atender à previsão.`;

    const blob = new Blob([conteudo], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `solicitacao_chips_${today}.txt`;
    link.click();
  };

  const salvarPrevisao = async (forcar = false) => {
    let chipsNecessarios = { claro: 0, vivo: 0, tim: 0 };
    Object.entries(envioChips.valores).forEach(([estado, qtd]) => {
      const q = Number(qtd);
      if (q > 0 && OPERADORAS_POR_ESTADO[estado]) {
        OPERADORAS_POR_ESTADO[estado].forEach(op => {
          if (op === 'CLARO') chipsNecessarios.claro += q;
          if (op === 'VIVO') chipsNecessarios.vivo += q;
          if (op === 'TIM') chipsNecessarios.tim += q;
        });
      }
    });

    const faltaClaro = Math.max(0, chipsNecessarios.claro - estoqueGeral.chips_claro);
    const faltaVivo = Math.max(0, chipsNecessarios.vivo - estoqueGeral.chips_vivo);
    const faltaTim = Math.max(0, chipsNecessarios.tim - estoqueGeral.chips_tim);
    const temFalta = faltaClaro > 0 || faltaVivo > 0 || faltaTim > 0;

    if (temFalta && !forcar) {
      setFaltaEstoque({ claro: faltaClaro, vivo: faltaVivo, tim: faltaTim });
      return;
    }

    const payload = { ...envioChips, alertaEstoque: temFalta };
    await api.post('/update-inventory', payload);
    
    setEnvioChips({ id: null, data: today, valores: ESTADOS_CHIPS.reduce((acc, est) => ({ ...acc, [est]: '' }), {}) });
    setFaltaEstoque(null);
    fetchHistorico();
    setActiveTab('historico');
  };

  const salvarEnvioFinal = async () => {
    setLoading(true);
    try {
      const payload = { id: idEdicaoFinal, data_geral: dataGeralEnvio, estados: envioFinal };
      await api.post('/save-envio-final', payload);
      
      // Atualiza estoque localmente após abate (travas/fontes)
      fetchEstoque();
      setEnvioFinal(initialEnvioFinalState);
      setIdEdicaoFinal(null);
      fetchHistoricoFinal();
      setActiveTab('historico');
    } catch (e) { alert("Erro ao salvar"); } finally { setLoading(false); }
  };

  const excluirItem = async (item: any) => {
    if (!window.confirm("Confirmar exclusão?")) return;
    try {
      if (viewHistorico === 'final') {
        await api.delete(`/delete-envio-final/${item.id}`);
      } else {
        await api.delete(`/delete-inventory/${item.id}`);
      }
      fetchHistorico(); fetchHistoricoFinal();
    } catch (e) { alert("Erro ao excluir."); }
  };

  const updateEnvioFinalField = (estado: string, campo: string, valor: any) => {
    setEnvioFinal((prev: any) => ({ ...prev, [estado]: { ...prev[estado], [campo]: valor } }));
  };

  const updateQtdCinta = (estado: string, tamanho: string, qtd: string) => {
    setEnvioFinal((prev: any) => ({
      ...prev,
      [estado]: {
        ...prev[estado],
        cintasPorTamanho: { ...(prev[estado].cintasPorTamanho || {}), [tamanho]: qtd === '' ? '' : Number(qtd) }
      }
    }));
  };

  const dadosFiltrados = (viewHistorico === 'previsao' ? historicoChips : historicoFinal).filter(item => {
    const dataItem = item.data || item.data_geral;
    return !searchDate || dataItem === searchDate;
  });

  return (
    <InventoryManagementWrapper style={{ background: 'transparent' }}>
      <style>{`
        body { background: #020617 !important; margin: 0; padding: 0; overflow-x: hidden; color: #ffffff; font-family: 'Courier New', monospace; }
        canvas { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: -1; display: block; opacity: 0.9; }
        .main-container { max-width: 1200px; margin: 0 auto; padding: 20px; position: relative; z-index: 1; }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseAlert { 0% { opacity: 1; } 50% { opacity: 0.4; } 100% { opacity: 1; } }
      `}</style>
      <canvas ref={canvasRef}></canvas>
      <div className="main-container">
        
        {/* Modal de Alerta de Estoque (Notificação) */}
        {faltaEstoque && (
          <div style={modalOverlay}>
            <div style={neonAlertBox}>
              <h2 style={{ color: '#ffcc00', marginTop: 0 }}>⚠️ ALERTA DE ESTOQUE</h2>
              <p style={{fontSize: '13px', color: '#cbd5e1'}}>A previsão excede o pátio de chips atual:</p>
              <ul style={{ listStyle: 'none', padding: 0 }}>
                {faltaEstoque.claro > 0 && <li style={alertListItem}>CLARO: -{faltaEstoque.claro} un.</li>}
                {faltaEstoque.vivo > 0 && <li style={alertListItem}>VIVO: -{faltaEstoque.vivo} un.</li>}
                {faltaEstoque.tim > 0 && <li style={alertListItem}>TIM: -{faltaEstoque.tim} un.</li>}
              </ul>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
                <button onClick={gerarRelatorioFaltaChips} style={btnReportAlert}>GERAR RELATÓRIO DE SOLICITAÇÃO</button>
                <button onClick={() => salvarPrevisao(true)} style={btnProsseguir}>PROSSEGUIR MESMO ASSIM</button>
                <button onClick={() => setFaltaEstoque(null)} style={btnBackAlert}>VOLTAR E AJUSTAR</button>
              </div>
            </div>
          </div>
        )}

        <header style={headerStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <div style={logoBadge}>MONITORAMENTO</div>
            <h1 style={{ color: '#fff', fontSize: '22px', letterSpacing: '1px', margin: 0 }}>MANAGEMENT SYSTEM</h1>
          </div>
          <button onClick={handleLogout} style={btnLogout}>SAIR</button>
        </header>

        <nav style={navStyle}>
          {['criar', 'estoque', 'envio-final', 'historico'].map(t => (
            <button key={t} onClick={() => setActiveTab(t)} style={tabStyle(activeTab === t)}>{t.toUpperCase()}</button>
          ))}
        </nav>

        <main style={glassBox}>
          {activeTab === 'criar' && (
            <div style={fadeUp}>
              <h3 style={sectionTitle}>{" > "} Nova Previsão de Envio</h3>
              <input type="date" value={envioChips.data} onChange={e => setEnvioChips({...envioChips, data: e.target.value})} style={glassInput}/>
              <div style={gridPrevisao}>
                {ESTADOS_CHIPS.map(est => (
                  <div key={est} style={inputGroup}>
                    <label style={labelStyle}>{est}</label>
                    <input type="number" placeholder="0" value={envioChips.valores[est]} onChange={e => setEnvioChips({...envioChips, valores: {...envioChips.valores, [est]: e.target.value}})} style={glassInputSmall}/>
                  </div>
                ))}
              </div>
              <button onClick={() => salvarPrevisao(false)} style={btnPrimary}>{envioChips.id ? 'ATUALIZAR_REGISTRO' : 'SALVAR PREVISÃO'}</button>
            </div>
          )}

          {activeTab === 'estoque' && (
            <div style={fadeUp}>
               <ChipManagement />
               <hr style={{ borderColor: 'rgba(59, 130, 246, 0.2)', margin: '30px 0' }} />
               <h3 style={sectionTitle}>Controle de Pátio</h3>
              <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
                <div style={{ flex: 1 }}><label style={labelStyle}>Data</label><input type="date" value={estoqueGeral.data_atualizacao} onChange={e => setEstoqueGeral({...estoqueGeral, data_atualizacao: e.target.value})} style={glassInput}/></div>
                <div style={{ flex: 1 }}><label style={labelStyle}>Travas</label><input type="number" value={estoqueGeral.travas} onChange={e => setEstoqueGeral({...estoqueGeral, travas: Number(e.target.value)})} style={glassInput}/></div>
                <div style={{ flex: 1 }}><label style={labelStyle}>Fontes</label><input type="number" value={estoqueGeral.fontes} onChange={e => setEstoqueGeral({...estoqueGeral, fontes: Number(e.target.value)})} style={glassInput}/></div>
              </div>

              <h3 style={{ ...sectionTitle, fontSize: '14px', marginTop: '10px' }}>Quantitativo Chips em Pátio</h3>
              <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
                <div style={{ flex: 1 }}><label style={labelStyle}>Claro</label><input type="number" value={estoqueGeral.chips_claro} onChange={e => setEstoqueGeral({...estoqueGeral, chips_claro: Number(e.target.value)})} style={{...glassInput, border: '1px solid rgba(231, 76, 60, 0.3)'}}/></div>
                <div style={{ flex: 1 }}><label style={labelStyle}>Vivo</label><input type="number" value={estoqueGeral.chips_vivo} onChange={e => setEstoqueGeral({...estoqueGeral, chips_vivo: Number(e.target.value)})} style={{...glassInput, border: '1px solid rgba(155, 89, 182, 0.3)'}}/></div>
                <div style={{ flex: 1 }}><label style={labelStyle}>Tim</label><input type="number" value={estoqueGeral.chips_tim} onChange={e => setEstoqueGeral({...estoqueGeral, chips_tim: Number(e.target.value)})} style={{...glassInput, border: '1px solid rgba(52, 152, 219, 0.3)'}}/></div>
              </div>

              <textarea value={estoqueGeral.observacoes} onChange={e => setEstoqueGeral({...estoqueGeral, observacoes: e.target.value})} style={glassTextArea} placeholder="Observações..."/>
              <button onClick={() => api.post('/save-subitens', estoqueGeral).then(() => alert('Sincronizado'))} style={btnPrimary}>SINCRONIZAR</button>
            </div>
          )}

          {activeTab === 'envio-final' && (
            <div style={fadeUp}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={sectionTitle}>RELATÓRIO SAÍDA GERAL</h3>
                <input type="date" value={dataGeralEnvio} onChange={e => setDataGeralEnvio(e.target.value)} style={{...glassInput, width: '200px', marginBottom: 0}}/>
              </div>
              <div style={gridEnvioFinal}>
                {ESTADOS_CHIPS.map(estado => (
                  <div key={estado} style={neonCard}>
                    <div style={cardHeader}>{estado}</div>
                    <div style={innerGrid}>
                      <div><label style={miniLabel}>Tz</label><input type="number" value={envioFinal[estado].tz} onChange={e => updateEnvioFinalField(estado, 'tz', e.target.value)} style={miniInput}/></div>
                      <div><label style={miniLabel}>F</label><input type="number" value={envioFinal[estado].fontes} onChange={e => updateEnvioFinalField(estado, 'fontes', e.target.value)} style={miniInput}/></div>
                      <div><label style={miniLabel}>T</label><input type="number" value={envioFinal[estado].travas} onChange={e => updateEnvioFinalField(estado, 'travas', e.target.value)} style={miniInput}/></div>
                      <div><label style={miniLabel}>DPP</label><input type="number" value={envioFinal[estado].dpp} onChange={e => updateEnvioFinalField(estado, 'dpp', e.target.value)} style={miniInput}/></div>
                    </div>
                    <div style={cintaSection}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: 'bold' }}>CINTAS</span>
                        <select value={envioFinal[estado].temCinta ? "sim" : "nao"} onChange={e => updateEnvioFinalField(estado, 'temCinta', e.target.value === "sim")} style={glassSelect}>
                          <option value="nao">NÃO</option><option value="sim">SIM</option>
                        </select>
                      </div>
                      {envioFinal[estado].temCinta && (
                        <div style={cintaScrollContainer}>
                          {TAMANHOS_DISPONIVEIS.map(tam => (
                            <div key={tam} style={cintaRow}>
                              <span>{tam}</span>
                              <input type="number" value={envioFinal[estado].cintasPorTamanho[tam] ?? ''} onChange={e => updateQtdCinta(estado, tam, e.target.value)} style={miniInput}/>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={salvarEnvioFinal} disabled={loading} style={btnPrimary}>{loading ? 'PROCESSANDO...' : 'FINALIZAR CARREGAMENTO'}</button>
            </div>
          )}

          {activeTab === 'historico' && (
            <div style={fadeUp}>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                <input type="date" value={searchDate} onChange={e => setSearchDate(e.target.value)} style={{...glassInput, marginBottom: 0}}/>
                <button onClick={() => setViewHistorico('previsao')} style={viewToggle(viewHistorico === 'previsao')}>[PREVISÕES]</button>
                <button onClick={() => setViewHistorico('final')} style={viewToggle(viewHistorico === 'final')}>[FINAIS]</button>
              </div>
              <div style={historyList}>
                {dadosFiltrados.map(item => (
                  <div key={item.id} style={{...historyItem, borderLeft: item.alertaEstoque ? '4px solid #ff4d4d' : '1px solid rgba(255,255,255,0.05)'}}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div style={dateBadge}>{formatarDataBR(item.data || item.data_geral)}</div>
                        <span style={{ fontWeight: 500, fontSize: '13px', color: '#00ff00' }}>id://{String(item.id).slice(-5)}</span>
                      </div>
                      {item.alertaEstoque && (
                        <span style={{ color: '#ff4d4d', fontWeight: 'bold', fontSize: '10px', animation: 'pulseAlert 1.5s infinite' }}>
                          [!] ESTOQUE INSUFICIENTE NO PÁTIO
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '15px' }}>
                      <button onClick={() => gerarRelatorioTXT(item)} style={btnReport}>[RELATÓRIO]</button>
                      <button onClick={() => viewHistorico === 'previsao' ? handleEditPrevisao(item) : handleEditFinal(item)} style={btnEdit}>[EDITAR]</button>
                      <button onClick={() => excluirItem(item)} style={btnDelete}>[APAGAR]</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </InventoryManagementWrapper>
  );
};

// --- ESTILOS ---
const modalOverlay: any = { position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const neonAlertBox: any = { background: '#0f172a', border: '2px solid #ffcc00', padding: '30px', borderRadius: '15px', boxShadow: '0 0 30px rgba(255, 204, 0, 0.2)', maxWidth: '400px', textAlign: 'center' };
const alertListItem: any = { padding: '8px', background: 'rgba(255, 204, 0, 0.1)', margin: '5px 0', borderRadius: '5px', color: '#ffcc00', fontWeight: 'bold', fontSize: '12px' };
const btnReportAlert: any = { background: '#3b82f6', color: '#fff', border: 'none', padding: '12px', borderRadius: '5px', fontWeight: 'bold', cursor: 'pointer' };
const btnProsseguir: any = { background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.3)', padding: '10px', borderRadius: '5px', cursor: 'pointer', fontSize: '12px' };
const btnBackAlert: any = { background: 'transparent', color: '#888', border: 'none', padding: '10px', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline' };

const headerStyle: any = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: '30px' };
const logoBadge: any = { background: 'linear-gradient(135deg, #1d4ed8, #3b82f6)', color: '#fff', padding: '5px 12px', borderRadius: '6px', fontWeight: 900, fontSize: '18px', boxShadow: '0 0 10px rgba(59, 130, 246, 0.4)' };
const btnLogout: any = { background: 'rgba(220, 53, 69, 0.2)', color: '#ff4d4d', border: '1px solid rgba(220, 53, 69, 0.3)', padding: '8px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' };
const navStyle: any = { display: 'flex', gap: '5px' };
const tabStyle = (active: boolean): any => ({ padding: '10px 20px', background: active ? 'rgba(30, 41, 59, 0.8)' : 'rgba(15, 23, 42, 0.3)', color: active ? '#60a5fa' : '#888888', border: '1px solid rgba(59, 130, 246, 0.2)', cursor: 'pointer', fontWeight: 'bold', borderRadius: '8px 8px 0 0', marginBottom: '-2px' });
const glassBox: any = { background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(20px)', padding: '30px', borderRadius: '0 12px 12px 12px', border: '1px solid rgba(59, 130, 246, 0.2)', color: '#ffffff' };
const fadeUp: any = { animation: 'fadeInUp 0.3s ease-out' };
const sectionTitle: any = { fontSize: '18px', fontWeight: 600, marginBottom: '20px', color: '#60a5fa' };
const labelStyle: any = { display: 'block', fontSize: '11px', color: '#94a3b8', marginBottom: '5px', fontWeight: 'bold' };
const glassInput: any = { width: '100%', padding: '12px', background: 'rgba(0, 0, 0, 0.5)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', marginBottom: '15px' };
const glassInputSmall: any = { ...glassInput, padding: '8px', marginBottom: '0' };
const glassTextArea: any = { ...glassInput, height: '100px', resize: 'none' };
const gridPrevisao: any = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: '15px' };
const inputGroup: any = { display: 'flex', flexDirection: 'column' };
const gridEnvioFinal: any = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' };
const neonCard: any = { background: 'rgba(30, 41, 59, 0.6)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '12px', padding: '15px' };
const cardHeader: any = { fontSize: '16px', fontWeight: 900, color: '#3b82f6', marginBottom: '15px' };
const innerGrid: any = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' };
const miniLabel: any = { fontSize: '10px', color: '#64748b' };
const miniInput: any = { width: '100%', background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.05)', color: '#fff', padding: '6px', borderRadius: '4px' };
const cintaSection: any = { marginTop: '15px', background: 'rgba(0,0,0,0.3)', padding: '10px', borderRadius: '8px' };
const glassSelect: any = { background: '#0f172a', color: '#fff', border: '1px solid #334155', borderRadius: '4px', fontSize: '10px' };
const cintaScrollContainer: any = { marginTop: '10px', maxHeight: '100px', overflowY: 'auto' };
const cintaRow: any = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#ffffff', fontSize: '12px' };
const btnPrimary: any = { width: '100%', padding: '15px', background: 'linear-gradient(90deg, #1d4ed8, #3b82f6)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', marginTop: '15px' };
const historyList: any = { display: 'flex', flexDirection: 'column', gap: '10px' };
const historyItem: any = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 20px', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' };
const dateBadge: any = { background: 'rgba(59, 130, 246, 0.2)', color: '#00ff00', padding: '4px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' };
const viewToggle = (active: boolean): any => ({ padding: '8px 20px', background: active ? '#1d4ed8' : 'transparent', color: active ? '#fff' : '#60a5fa', border: '1px solid #1d4ed8', borderRadius: '6px', cursor: 'pointer' });
const btnReport: any = { background: 'transparent', color: '#00ff00', border: 'none', cursor: 'pointer', fontWeight: 'bold', textDecoration: 'underline', fontSize: '12px' };
const btnEdit: any = { background: 'transparent', color: '#60a5fa', border: 'none', cursor: 'pointer', fontWeight: 'bold', textDecoration: 'underline', fontSize: '12px' };
const btnDelete: any = { background: 'transparent', color: '#ff4d4d', border: 'none', cursor: 'pointer', fontWeight: 'bold', textDecoration: 'underline', fontSize: '12px' };

export default InventoryManagement;