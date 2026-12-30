# Ponto dos Amigos

Aplicação individual de controle de ponto com Next.js 15, TypeScript, Tailwind CSS e Supabase.

## 1. Preparar o Supabase
1. Crie um projeto em https://supabase.com.
2. Abra **SQL Editor**, crie uma consulta e execute todo o conteúdo de `supabase/schema.sql`.
3. Em **Authentication → Providers → Email**, habilite Email. Para testes, você pode desabilitar temporariamente a confirmação de e-mail; em produção, prefira mantê-la habilitada e configurar SMTP.
4. Em **Project Settings → API**, copie Project URL e a chave `anon`/publishable.

## 2. Rodar localmente
```bash
cp .env.example .env.local
# preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```
Abra http://localhost:3000.

## 3. Publicar
1. Envie a pasta do projeto para um repositório GitHub.
2. No Vercel, escolha **Add New → Project** e importe o repositório.
3. Em **Environment Variables**, cadastre as mesmas duas variáveis do `.env.local`.
4. Clique em Deploy. A cada `git push`, o Vercel fará novo deploy.

## Regras e cálculos
- A jornada padrão é 8 horas líquidas por dia e pode ser alterada em Configurações.
- Horas trabalhadas = (saída final − chegada) − (volta do descanso − saída para descanso).
- Horas extras = máximo entre zero e (horas trabalhadas − meta diária).
- Feriado trabalhado é sinalizado separadamente; não é somado automaticamente em dobro porque o pagamento depende da regra trabalhista/acordo aplicável.
- Registros incompletos não entram nos totais até que os quatro horários estejam preenchidos.
- O fuso padrão é `America/Bahia`; o usuário pode escolher outro fuso nas configurações.

## Segurança
A chave `anon` é própria para uso no navegador quando RLS está habilitado. **Nunca** coloque `service_role` no frontend ou em variáveis `NEXT_PUBLIC_*`. A política RLS é a barreira real de isolamento; a interface não substitui autorização no banco.

## Instalar como aplicativo no celular (PWA)
O projeto agora pode ser instalado pela opção **Adicionar à tela inicial** do navegador, com ícone próprio e abertura em tela cheia. Publique em HTTPS (por exemplo, Vercel) e abra o endereço no celular:
- **Android (Chrome):** menu ⋮ → Instalar app (ou Adicionar à tela inicial).
- **iPhone (Safari):** Compartilhar → Adicionar à Tela de Início.

O PWA continua usando o mesmo projeto Next.js e o mesmo Supabase; não é necessário criar outro banco. O service worker guarda os recursos básicos do aplicativo, mas as operações com login e Supabase ainda dependem de conexão com a internet.
