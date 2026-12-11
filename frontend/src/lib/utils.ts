import { toast } from 'sonner'
import { errorMessage } from '@/api/client'

export { cn } from 'cn'

export async function act<T>(task: Promise<T>, success: string | ((result: T) => string)): Promise<T | null> {
  try {
    const result = await task
    toast.success(typeof success === 'function' ? success(result) : success)
    return result
  } catch (err) {
    toast.error(errorMessage(err))
    return null
  }
}
