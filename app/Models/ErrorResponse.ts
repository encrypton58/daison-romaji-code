import ErrorDetailModel from 'App/Models/ErrorDetailModel'

export default class ErrorResponse {
  type: string
  title: string
  status: number
  detail: string
  more: ErrorDetailModel[] | undefined

  constructor(type: string, title: string, status: number, detail: string) {
    this.type = type
    this.title = title
    this.status = status
    this.detail = detail
  }

  setMore(more: ErrorDetailModel[]) {
    this.more = more
  }
}
