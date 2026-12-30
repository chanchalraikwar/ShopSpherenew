import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { API_BASE_URL } from '../../../../core/config/api.config';
interface Item {id:string;name:string;category:string;price:number;sellerId?:string;}
interface Rule {id:string;scope:string;percent:number;active:boolean;startsAt:string;endsAt:string;sellerId?:string;}
@Component({standalone:true,imports:[FormsModule],templateUrl:'./product-discounts.html',styleUrl:'./product-discounts.scss'})
export class ProductDiscounts {
 private http=inject(HttpClient); sellerMode=inject(ActivatedRoute).snapshot.data['sellerMode']===true; url=API_BASE_URL+'/product-promotions';
 items=signal<Item[]>([]);rules=signal<Rule[]>([]);message=signal('');busy=signal(false); sellers=signal<{id:string;businessName:string}[]>([]);
 scope='all';sellerId='';category='';percent=20;active=true;selected=new Set<string>();example=999;start=new Date().toISOString().slice(0,16);end=new Date(Date.now()+30*86400000).toISOString().slice(0,16);
 constructor(){this.load();this.http.get<Item[]>(this.url+'/products').subscribe({next:x=>this.items.set(x),error:e=>this.fail(e)});if(!this.sellerMode)this.http.get<{id:string;businessName:string}[]>(API_BASE_URL+'/admin/coupons/sellers').subscribe({next:x=>this.sellers.set(x),error:e=>this.fail(e)});}
 visible(){return this.items().filter(x=>!this.sellerId||x.sellerId===this.sellerId);}
 categories(){return [...new Set(this.visible().map(x=>x.category))];}
 toggleItem(id:string,on:boolean){if(on)this.selected.add(id);else this.selected.delete(id);}
 fail(e:any){this.busy.set(false);this.message.set(e.error?.message||'Request failed ('+e.status+')');}
 load(){this.http.get<Rule[]>(this.url).subscribe({next:x=>this.rules.set(x),error:e=>this.fail(e)});}
 save(){if(!this.start||!this.end||this.percent<1||this.percent>90||this.end<=this.start)return;this.busy.set(true);this.http.post(this.url,{scope:this.scope,sellerId:this.sellerId||null,category:this.category,productIds:[...this.selected],percent:this.percent,active:this.active,startsAt:this.start+':00Z',endsAt:this.end+':00Z'}).subscribe({next:()=>{this.busy.set(false);this.message.set('Discount created.');this.load();},error:e=>this.fail(e)});}
 toggle(r:Rule){this.http.patch(this.url+'/'+r.id+'/active',!r.active).subscribe({next:()=>this.load(),error:e=>this.fail(e)});}
}
