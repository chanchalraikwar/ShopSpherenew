import { Component, inject, effect, signal, DestroyRef } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { from, of, concatMap, catchError, tap, finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LocalizationService } from '../../../../core/localization/localization.service';
import { API_BASE_URL } from '../../../../core/config/api.config';
import { AuthService } from '../../../auth/services/auth.service';
import { SellerService, SellerApplicationResponse } from '../../services/seller.service';
@Component({selector:'app-india-seller-registration', standalone:true, imports:[FormsModule], templateUrl:'./india-seller-registration.html', styleUrl:'./india-seller-registration.css'})
export class IndiaSellerRegistration {
 readonly region=inject(LocalizationService); private router=inject(Router); private http=inject(HttpClient); private destroy=inject(DestroyRef); private seller=inject(SellerService); readonly auth=inject(AuthService);
 readonly busy=signal(false); readonly loading=signal(true); readonly error=signal(''); readonly application=signal<SellerApplicationResponse|null>(null); readonly failed=signal(false);
 readonly reapplying=signal(false); readonly uploadMessages=signal<Record<string,string>>({});
 readonly documents=signal<{kind:string;status:string;reason?:string}[]>([]); readonly uploading=signal('');
 readonly documentTypes=[{kind:'pan',label:'PAN proof'},{kind:'identity',label:'Masked identity proof'},{kind:'gst',label:'GST / enrolment proof (if applicable)'},{kind:'bank',label:'Bank proof'},{kind:'address',label:'Business address proof'},{kind:'licence',label:'Business licence (if applicable)'}];
 canUpload(kind:string):boolean {const saved=this.documents().find(d=>d.kind===kind);return this.application()?.status==='Pending' && (!saved || saved.status==='Replacement required');}
 loadDocuments(){this.http.get<{kind:string;status:string;reason?:string}[]>(`${API_BASE_URL}/seller-documents/mine`).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>this.documents.set(r),error:(e:HttpErrorResponse)=>this.error.set(this.describeError(e))});}
 private describeError(e:HttpErrorResponse):string {
   const body=e.error; const detail=body?.message || body?.detail || body?.title;
   return `HTTP ${e.status}: ${typeof detail==='string'?detail:e.status===0?'Cannot reach API. Check backend and CORS.':e.status===401?'Sign in again.':e.status===403?'Customer access required.':e.status===503?'Private document storage is not configured.':'Request failed. Check backend logs.'}`;
 }
 beginReapply(){const a=this.application();if(!a||a.status!=='Rejected'||a.country!=='India')return;
   this.form={...this.form,businessName:a.businessName,businessEmail:a.businessEmail,phoneNumber:a.phoneNumber,address:a.address,city:a.city,province:a.province,postalCode:a.postalCode,indiaKyc:{...this.form.indiaKyc,accepted:false}};
   this.changeGst('');this.error.set('');this.contactStep.set(true);this.resetContact('email');this.resetContact('mobile');this.reapplying.set(true);
 }
 readonly contactStep=signal(true);
 readonly contactBusy=signal(false);
 readonly verified=signal({email:false,mobile:false});
 readonly codes={email:'',mobile:''};
 readonly demoCodes=signal({email:'',mobile:''});
 readonly gstChoice=signal<'yes'|'no'|''>('');
 readonly gstStatus=signal('');
 destination(channel:'email'|'mobile'){return channel==='email'?this.form.businessEmail:this.form.phoneNumber;}
 resetContact(channel:'email'|'mobile'){this.verified.update(v=>({...v,[channel]:false}));this.demoCodes.update(v=>({...v,[channel]:''}));this.codes[channel]='';}
 contactAction(channel:'email'|'mobile',verify:boolean){
   if(this.contactBusy())return;this.contactBusy.set(true);this.error.set('');
   this.http.post<{developmentCode?:string;verified?:boolean}>(`${API_BASE_URL}/seller-contact/${verify?'verify':'send'}`,{channel,destination:this.destination(channel),code:this.codes[channel]}).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.contactBusy.set(false))).subscribe({next:r=>{if(verify)this.verified.update(v=>({...v,[channel]:r.verified===true}));else {this.resetContact(channel);this.demoCodes.update(v=>({...v,[channel]:r.developmentCode||''}));}},error:e=>this.error.set(this.describeError(e))});
 }
 changeGst(choice:'yes'|'no'|''){
   this.gstChoice.set(choice); this.changeGstStatus('');
 }
 changeGstStatus(status:string){
   this.gstStatus.set(status); this.form.indiaKyc.gstStatus=status;
   this.form.indiaKyc.gstin=''; this.form.indiaKyc.enrolment='';
   this.selectedFiles.update(f=>{const n={...f};delete n['gst'];return n;});
   this.uploadMessages.update(m=>{const n={...m};delete n['gst'];return n;});
 }
 visibleDocuments(){return this.documentTypes.filter(d=>d.kind!=='gst'||['Regular','Composition','Enrolment'].includes(this.gstStatus()));}
 readonly selectedFiles=signal<Record<string,File>>({});
 selectDocument(kind:string,event:Event){
   const input=event.target as HTMLInputElement; const file=input.files?.[0];
   this.selectedFiles.update(files=>{const next={...files};delete next[kind];return next;});
   if(!file)return;
   if(!file.size||file.size>5*1024*1024||!/\.(pdf|jpe?g|png)$/i.test(file.name)){
     this.uploadMessages.update(m=>({...m,[kind]:'Choose a nonempty PDF, JPG or PNG up to 5 MB.'}));input.value='';return;
   }
   this.selectedFiles.update(files=>({...files,[kind]:file}));
   this.uploadMessages.update(m=>({...m,[kind]:'Ready to upload on submission.'}));
 }
 private uploadSelected(){
   from(Object.entries(this.selectedFiles())).pipe(concatMap(([kind,file])=>{
     const data=new FormData();data.append('file',file,file.name);this.uploading.set(kind);
     return this.http.post(`${API_BASE_URL}/seller-documents/mine/${kind}`,data).pipe(
       tap(()=>{this.uploadMessages.update(m=>({...m,[kind]:'Uploaded successfully.'}));this.selectedFiles.update(files=>{const next={...files};delete next[kind];return next;});}),
       catchError((e:HttpErrorResponse)=>{this.uploadMessages.update(m=>({...m,[kind]:this.describeError(e)}));return of(null);})
     );
   }),takeUntilDestroyed(this.destroy),finalize(()=>{this.uploading.set('');this.busy.set(false);})).subscribe({complete:()=>{if(!this.destroy.destroyed)this.loadDocuments();}});
 }
 retrySelected(){if(!this.busy()&&!this.uploading()&&this.application()?.status==='Pending'){this.busy.set(true);this.uploadSelected();}}
 upload(kind:string,event:Event){const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!file||this.uploading()||!this.canUpload(kind))return;
   const message=(value:string)=>this.uploadMessages.update(m=>({...m,[kind]:value}));
   if(file.size===0||file.size>5*1024*1024||!/\.(pdf|jpe?g|png)$/i.test(file.name)){message('Choose a nonempty PDF, JPG or PNG up to 5 MB.');input.value='';return;}
   const data=new FormData();data.append('file',file,file.name);this.uploading.set(kind);message('Uploading…');
   this.http.post(`${API_BASE_URL}/seller-documents/mine/${kind}`,data).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>{this.uploading.set('');input.value='';message('Uploaded successfully.');this.loadDocuments();},error:(e:HttpErrorResponse)=>{this.uploading.set('');input.value='';message(this.describeError(e));}});
 }
 readonly states='Andaman and Nicobar Islands|Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chandigarh|Chhattisgarh|Dadra and Nagar Haveli and Daman and Diu|Delhi|Goa|Gujarat|Haryana|Himachal Pradesh|Jammu and Kashmir|Jharkhand|Karnataka|Kerala|Ladakh|Lakshadweep|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Puducherry|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal'.split('|');
 form={businessName:'',businessEmail:'',phoneNumber:'',address:'',city:'',province:'',postalCode:'',country:'India',indiaKyc:{storeName:'',ownerName:'',businessType:'',pan:'',identityMethod:'',aadhaarLast4:'',gstStatus:'',gstin:'',enrolment:'',bankName:'',accountHolder:'',accountLast4:'',ifsc:'',licenceReference:'',accepted:false}};
 constructor(){effect(()=>{if(this.region.country()!=='IN') void this.router.navigate(['/seller/apply']);}); this.seller.getMyApplication().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.application.set(r);this.loading.set(false);if(r.country==='India')this.loadDocuments();},error:(e:HttpErrorResponse)=>{this.loading.set(false);if(e.status!==404){this.failed.set(true);this.error.set('Unable to load existing application. Reload to retry.');}}});}
 submit(registration: NgForm){registration.form.markAllAsTouched();if(!this.gstChoice() || !this.gstStatus() || registration.invalid || !this.form.indiaKyc.accepted || !this.verified().email || !this.verified().mobile)return;if(this.busy()||this.failed()||(this.application()&&!this.reapplying())||this.region.country()!=='IN'||this.auth.currentUser()?.role?.toLowerCase()!=='customer')return;this.busy.set(true);this.error.set('');this.http.post<SellerApplicationResponse>(`${API_BASE_URL}/sellers/register`,this.form).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.application.set(r);this.reapplying.set(false);this.uploadSelected();},error:e=>{this.error.set(this.describeError(e));this.busy.set(false);}});}
}
