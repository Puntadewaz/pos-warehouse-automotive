import { ReceivablesBoard } from "@/components/receivables-board";
import { receivableAccounts } from "@/services/receivables";

export default async function ReceivablesPage() {
  const accounts = await receivableAccounts();
  return <ReceivablesBoard accounts={accounts} />;
}
