import { LocalizedPricePipe } from '../../../../core/localization/localized-price.pipe';
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../auth/services/auth.service';
import { API_BASE_URL } from '../../../../core/config/api.config';
interface Address { label:string; recipient:string; line1:string; city:string; state:string; postalCode:string; country:string; phone:string; isDefault:boolean; }
interface ProfileData { displayName:string; email:string; role:string; preferences:{photo?:string; phone:string; language:string; marketing:boolean; addresses:Address[]}; }
@Component({selector:'app-profile',standalone:true,imports:[RouterLink,FormsModule,LocalizedPricePipe],templateUrl:'./profile.html',styleUrl:'./profile.scss'})
export class Profile {
  readonly authService=inject(AuthService);
  private http=inject(HttpClient);
  private url=`${API_BASE_URL}/profile`;
  data=signal<ProfileData|null>(null); busy=signal(false); error=signal(''); message=signal('');
  tab=signal('Personal information'); tabs=['Personal information','Addresses','Login & security','Preferences','Wishlist'];
  currentPassword=''; newPassword=''; confirmPassword='';
  constructor(){this.load();}
  load(){this.busy.set(true);this.error.set('');this.http.get<ProfileData>(this.url).subscribe({next:d=>{this.data.set(d);this.busy.set(false);},error:e=>this.fail(e)});}
  fail(e:any){this.error.set(e?.error?.message || e?.error?.title || 'Request failed. Please try again.');this.busy.set(false);}
  addAddress(){const d=this.data();if(!d||d.preferences.addresses.length>=10)return;d.preferences.addresses.push({label:'Home',recipient:d.displayName,line1:'',city:'',state:'',postalCode:'',country:'India',phone:d.preferences.phone,isDefault:d.preferences.addresses.length===0});}
  removeAddress(i:number){this.data()?.preferences.addresses.splice(i,1);}
  makeDefault(i:number){this.data()?.preferences.addresses.forEach((a,j)=>a.isDefault=i===j);}
  save(){const d=this.data();if(!d||this.busy())return;this.busy.set(true);this.error.set('');this.message.set('');this.http.put(this.url,{displayName:d.displayName,...d.preferences}).subscribe({next:()=>{this.busy.set(false);this.message.set('Profile saved.');},error:e=>this.fail(e)});}
  changePassword(){if(this.busy())return;this.error.set('');this.message.set('');if(this.newPassword.length<12||this.newPassword!==this.confirmPassword){this.error.set('Use at least 12 characters and matching passwords.');return;}this.busy.set(true);this.http.post(`${this.url}/password`,{currentPassword:this.currentPassword,newPassword:this.newPassword}).subscribe({next:()=>{this.currentPassword=this.newPassword=this.confirmPassword='';this.busy.set(false);this.authService.logout();},error:e=>this.fail(e)});}
  wishlist=signal<{id:string;name:string;price:number;currencyCode:string}[]>([]);
  selectTab(t:string){this.tab.set(t);if(t==='Wishlist')this.loadWishlist();}
  loadWishlist(){this.http.get<{id:string;name:string;price:number;currencyCode:string}[]>(`${API_BASE_URL}/wishlist`).subscribe({next:r=>this.wishlist.set(r),error:e=>this.fail(e)});}
  removeWish(id:string){this.http.delete(`${API_BASE_URL}/wishlist/${id}`).subscribe({next:()=>this.loadWishlist(),error:e=>this.fail(e)});}
  revokeAll(){if(!confirm("Sign out all devices?"))return;this.http.post(`${this.url}/sessions/revoke-all`,{}).subscribe({next:()=>this.authService.logout(),error:e=>this.fail(e)});}
  uploadPhoto(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;if(file.size>512000||!['image/png','image/jpeg'].includes(file.type)){this.error.set('Choose a PNG or JPEG under 500 KiB.');return;}const reader=new FileReader();reader.onerror=()=>this.error.set('Unable to read image.');reader.onload=()=>{this.busy.set(true);this.http.put<{photo:string}>(`${this.url}/photo`,{base64:String(reader.result).split(',')[1]}).subscribe({next:r=>{this.data.update(d=>d?{...d,preferences:{...d.preferences,photo:r.photo}}:d);this.busy.set(false);},error:e=>this.fail(e)});};reader.readAsDataURL(file);}
  removePhoto(){this.busy.set(true);this.http.delete(`${this.url}/photo`).subscribe({next:()=>{this.data.update(d=>d?{...d,preferences:{...d.preferences,photo:''}}:d);this.busy.set(false);},error:e=>this.fail(e)});}
  tr(key:string){const hi:Record<string,string>={'Personal information':'व्यक्तिगत जानकारी','Addresses':'पते','Login & security':'लॉगिन और सुरक्षा','Preferences':'प्राथमिकताएँ','Wishlist':'पसंदीदा उत्पाद','Manage your account':'अपना खाता प्रबंधित करें','Save changes':'बदलाव सहेजें','My orders':'मेरे ऑर्डर','Sign out':'साइन आउट','Full name':'पूरा नाम','Profile photo':'प्रोफ़ाइल फ़ोटो','Remove photo':'फ़ोटो हटाएँ'};return this.data()?.preferences.language==='Hindi'?(hi[key]??key):key;}
  logout(){this.authService.logout();}
}
