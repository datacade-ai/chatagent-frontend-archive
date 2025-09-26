// src/app/dashboard/agents/[id]/activity/page.tsx
import AgentActivity from './components/AgentActivity';

export default function Page({ params }: { params: { id: string } }) {
  return <AgentActivity params={{ id: params.id }} />;
}