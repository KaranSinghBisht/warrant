import { IncidentDetailClient } from "@/components/incidents/IncidentDetailClient";

export default async function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IncidentDetailClient key={id} incidentId={id} />;
}
