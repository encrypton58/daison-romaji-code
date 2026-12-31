export default class ErrorDetailModel {
  code: string
  field: string
  message: string
  reason?: string

  constructor(code: string, field: string, message: string, reason?: string) {
    this.code = code
    this.field = field
    this.message = message
    this.reason = reason
  }
}
