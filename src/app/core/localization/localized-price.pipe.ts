import { Pipe, PipeTransform, inject } from '@angular/core';
import { LocalizationService } from './localization.service';
@Pipe({name:'localizedPrice',standalone:true,pure:false})
export class LocalizedPricePipe implements PipeTransform {
  private readonly localization=inject(LocalizationService);
  transform(value:number|string|null|undefined,currency?:string):string { return this.localization.format(value,currency); }
}
