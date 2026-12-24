import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Ponto Amigo | Controle de jornada",
  description: "Controle pessoal de ponto, horas extras e feriados trabalhados."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}