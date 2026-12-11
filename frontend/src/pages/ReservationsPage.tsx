import { ResourcePage } from '@/components/crud/ResourcePage'
import { reservationsConfig } from '@/config/resources'

export default function ReservationsPage() {
  return <ResourcePage config={reservationsConfig} />
}
