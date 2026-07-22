import { Component, ElementRef, HostListener, Input, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

export interface DropdownLink {
  path: string;
  label: string;
}

// Groups a cluster of nav links behind one header item (click-to-toggle,
// closes on outside click or on picking a link) — used to keep the header
// from growing one link per feature as the app's page count grows.
@Component({
  selector: 'app-header-dropdown',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header-dropdown.component.html',
  styleUrl: './header-dropdown.component.scss',
})
export class HeaderDropdownComponent {
  private readonly elementRef = inject(ElementRef);
  private readonly router = inject(Router);

  @Input({ required: true }) label!: string;
  @Input({ required: true }) links: DropdownLink[] = [];

  open = signal(false);

  get isActive(): boolean {
    return this.links.some((l) => this.router.url.startsWith(l.path));
  }

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.close();
    }
  }
}
