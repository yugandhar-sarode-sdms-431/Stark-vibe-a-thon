import { ResourcePage } from '@/components/crud/ResourcePage'
import { usersConfig } from '@/config/resources'

export default function UsersPage() {
  return <ResourcePage config={usersConfig} />
}
