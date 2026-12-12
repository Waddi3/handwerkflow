export interface ApiSuccessResponse<T> {
  success: true
  message: string | null
  data: T
}

export interface ApiErrorResponse {
  success: false
  message: string
  code: string
  errors: Record<string, string[]> | null
}
