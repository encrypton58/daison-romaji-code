import { Exception } from '@adonisjs/core/build/standalone'
import ErrorResponse from 'App/Models/ErrorResponse'

export default class ApiException extends Exception {
  constructor(public errorResponse: ErrorResponse) {
    super(errorResponse.title, errorResponse.status, errorResponse.type)
  }
}
