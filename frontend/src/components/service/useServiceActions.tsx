import { useState } from 'react'
import { reservationsApi, serviceApi } from '@/api/resources'
import type { DiningTable, Reservation, TableState, WalkInInput } from '@/api/types'
import { ConfirmDialog, type ConfirmRequest } from '@/components/ConfirmDialog'
import { SeatDialog } from '@/components/service/SeatDialog'
import { act } from '@/lib/utils'

export type ServiceActions = ReturnType<typeof useServiceActions>['actions']

export function useServiceActions(refresh: () => void) {
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const [seatTarget, setSeatTarget] = useState<Reservation | null>(null)

  const run = async <T,>(task: Promise<T>, message: string | ((result: T) => string)) => {
    const result = await act(task, message)
    if (result !== null) refresh()
    return result
  }

  const actions = {
    openSeat: (r: Reservation) => setSeatTarget(r),
    seatAt: (r: Reservation, table: Pick<DiningTable, 'id' | 'label'>) =>
      run(reservationsApi.setStatus(r.id, 'seated', table.id), `${r.guest_name} seated at ${table.label}`),
    complete: (r: Reservation) =>
      run(reservationsApi.setStatus(r.id, 'completed'), `${r.table_label ?? 'Table'} cleared and marked for cleaning`),
    addWalkIn: (input: WalkInInput) => run(reservationsApi.addWalkIn(input), (r) => `${r.guest_name} added to the waitlist`),
    setTableState: (table: Pick<DiningTable, 'id' | 'label'>, state: TableState) =>
      run(
        serviceApi.setTableState(table.id, state),
        state === 'available' ? `${table.label} is ready for guests` : `${table.label} set to ${state === 'cleaning' ? 'cleaning' : 'out of service'}`,
      ),
    noShow: (r: Reservation) =>
      setConfirm({
        title: `Mark ${r.guest_name} as no-show?`,
        description: `Their ${r.start_time} booking for ${r.party_size} is closed and ${r.table_label ?? 'the table'} is released.`,
        confirmLabel: 'Mark no-show',
        destructive: true,
        action: async () => (await run(reservationsApi.setStatus(r.id, 'no_show'), `${r.guest_name} marked as no-show`)) !== null,
      }),
    cancel: (r: Reservation) =>
      setConfirm({
        title: `Cancel ${r.guest_name}'s booking?`,
        description: `${r.start_time} for ${r.party_size}. ${r.table_label ?? 'The table'} becomes free for other guests.`,
        confirmLabel: 'Cancel booking',
        destructive: true,
        action: async () => (await run(reservationsApi.setStatus(r.id, 'cancelled'), `${r.guest_name}'s booking cancelled`)) !== null,
      }),
    left: (r: Reservation) =>
      setConfirm({
        title: `Remove ${r.guest_name} from the waitlist?`,
        description: 'Use this when the party left without being seated.',
        confirmLabel: 'Mark as left',
        destructive: true,
        action: async () => (await run(reservationsApi.setStatus(r.id, 'cancelled'), `${r.guest_name} removed from the waitlist`)) !== null,
      }),
    outOfService: (table: Pick<DiningTable, 'id' | 'label'>) =>
      setConfirm({
        title: `Take ${table.label} out of service?`,
        description: 'New bookings and walk-ins will skip this table until an admin returns it to service.',
        confirmLabel: 'Set out of service',
        destructive: true,
        action: async () => (await actions.setTableState(table, 'out_of_service')) !== null,
      }),
  }

  const dialogs = (
    <>
      <SeatDialog reservation={seatTarget} onClose={() => setSeatTarget(null)} onSeated={refresh} />
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  )

  return { actions, dialogs }
}
