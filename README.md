# Ponto Amigo

Aplicação web de controle pessoal de jornada, feita com Next.js App Router, TypeScript, Tailwind CSS e Supabase Auth/PostgreSQL.

## Recursos

- Cadastro, login, logout e recuperação de senha por e-mail.
- Perfil com nome, carga horária diária e regra de feriado.
- Quatro marcações diárias, botão para registrar o próximo evento e edição manual.
- Validação de sequência dos horários, cálculo de jornada líquida e extras.
- Histórico mensal, destaque de feriados e exportação CSV.
- RLS para que cada conta consulte e altere apenas os próprios dados.

## 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com/).
2. Abra **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e execute.
3. Em **Project Settings → API**, copie a Project URL e a chave `anon`/`publishable`.
4. Em **Authentication → URL Configuration**, configure a Site URL para `http://localhost:3000` durante o desenvolvimento e adicione `http://localhost:3000/auth/callback` em Redirect URLs. Depois inclua também o domínio de produção da Vercel, por exemplo `https://seu-app.vercel.app/auth/callback`.
5. Para o fluxo de cadastro, confirme o e-mail conforme a configuração de confirmação do Supabase Auth. Configure SMTP próprio em produção para melhor entrega.

## 2. Rodar localmente

Requer Node.js 20 ou superior.

```bash
npm install
cp .env.example .env.local
```

Edite `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-public
```

Depois:

```bash
npm run dev
```

Acesse http://localhost:3000.

## 3. Deploy na Vercel

1. Envie este projeto para um repositório Git (GitHub, GitLab ou Bitbucket).
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. Em **Environment Variables**, cadastre `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` com os valores do projeto Supabase.
4. Faça o deploy. Em Supabase → Authentication → URL Configuration, defina a Site URL com o domínio real e adicione `https://SEU-DOMINIO/auth/callback` em Redirect URLs.
5. Faça um novo deploy se alterar variáveis de ambiente.

## Observações importantes sobre os cálculos

- Os horários são guardados como `time` local, pois representam horas do relógio do dia de trabalho. O cálculo suporta jornada que atravessa a meia-noite.
- O intervalo só é descontado quando os dois horários de intervalo estão preenchidos. Registros incompletos não são tratados como jornada fechada.
- Regra padrão de extras: `max(0, horas trabalhadas - carga diária)`.
- Com **Feriado: todas as horas como extras** ativado no perfil, toda a jornada registrada em dia marcado como feriado entra no total de extras. Desativado, vale a regra diária padrão.
- Este é um controle pessoal estimativo, não um sistema oficial de folha/ponto. Adicional de feriado, banco de horas, escalas, tolerâncias e convenções coletivas dependem da regra aplicável ao vínculo de trabalho. O app não calcula adicional financeiro nem substitui validação do RH/contador.

## Segurança

- Não existe chave `service_role` no frontend.
- Consultas e mutações são executadas com a sessão do usuário autenticado.
- RLS está habilitado nas duas tabelas com políticas por `auth.uid()`.
- O `user_id` é preenchido pelo default `auth.uid()` no banco; a política impede gravar registros de outro usuário.
