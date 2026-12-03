import { Component } from '@angular/core';

import { ErrorPage } from '../error-page/error-page';

@Component({
  selector: 'app-forbidden',
  imports: [ErrorPage],
  template: '<app-error-page code="403" />',
})
export class Forbidden {}
