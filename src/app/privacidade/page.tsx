import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de privacidade" };

/**
 * MODELO de política. Antes de vender o serviço, preencha os campos entre
 * colchetes e peça a revisão de um advogado.
 */
export default function Privacidade() {
  return (
    <main className="wrap">
      <h1>Política de privacidade</h1>
      <p className="muted">Modelo inicial — revise com um advogado antes de publicar. Controlador: [RAZÃO SOCIAL, CNPJ]. Contato do encarregado (DPO): [E-MAIL].</p>
      <div className="card">
        <h2>Quais dados tratamos</h2>
        <p>Dos assinantes: nome, e-mail, senha (armazenada apenas como hash) e dados de cobrança processados pelo Stripe. Dos clientes finais que conversam pelo WhatsApp: número de telefone, nome de perfil, mensagens trocadas e agendamentos.</p>
        <h2>Para que usamos</h2>
        <p>Para prestar o serviço de atendimento e agendamento. O negócio assinante é o controlador dos dados dos seus clientes; o AtendeJá atua como operador (LGPD, art. 5º).</p>
        <h2>Com quem compartilhamos</h2>
        <p>Com os fornecedores necessários para o serviço funcionar: Meta (WhatsApp Cloud API), Anthropic (processamento das mensagens por IA), Stripe (pagamentos) e o provedor de hospedagem. Não vendemos dados.</p>
        <h2>Por quanto tempo guardamos</h2>
        <p>As mensagens são apagadas automaticamente após o prazo de retenção configurado (padrão: 180 dias). Ao excluir a conta, todos os dados do negócio são apagados.</p>
        <h2>Seus direitos</h2>
        <p>Você pode exportar e excluir seus dados a qualquer momento em “Conta” no painel, e apagar o histórico de um cliente específico em “Conversas”. Outros pedidos: [E-MAIL].</p>
        <h2>Segurança</h2>
        <p>Conexões criptografadas (HTTPS), credenciais de integração criptografadas em repouso, senhas com hash, controle de acesso por negócio e limites de uso contra abuso.</p>
      </div>
      <p><Link href="/">Voltar</Link></p>
    </main>
  );
}
