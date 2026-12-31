import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { POLICIES, POLICY_VERSION } from './policies';
@Component({standalone:true, imports:[RouterLink], templateUrl:'./legal.html', styleUrl:'./legal.css'})
export class Legal {
 readonly policies=POLICIES; readonly version=POLICY_VERSION;
 readonly slug=toSignal(inject(ActivatedRoute).paramMap.pipe(map(p=>p.get('slug'))),{initialValue:null});
 get selected(){return this.policies.find(p=>p.slug===this.slug());}
}
