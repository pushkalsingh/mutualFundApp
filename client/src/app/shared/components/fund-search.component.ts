import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { FundService } from '../../core/services/fund.service';
import { Scheme } from '../../core/models/scheme.model';

@Component({
  selector: 'app-fund-search',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './fund-search.component.html',
  styleUrl: './fund-search.component.scss',
})
export class FundSearchComponent {
  private readonly fundService = inject(FundService);
  private readonly queryChanges = new Subject<string>();

  @Output() fundSelected = new EventEmitter<Scheme>();
  // When true, clears the input after selection instead of showing the
  // picked name — used on the multi-fund Compare page so the box is
  // immediately ready to search for the next fund to add.
  @Input() clearOnSelect = false;

  query = '';
  results = signal<Scheme[]>([]);
  showResults = signal(false);

  constructor() {
    this.queryChanges
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) => (q.trim().length >= 2 ? this.fundService.search(q) : of([] as Scheme[]))),
      )
      .subscribe((results) => {
        this.results.set(results);
        this.showResults.set(results.length > 0);
      });
  }

  onInput(value: string): void {
    this.query = value;
    this.queryChanges.next(value);
  }

  select(scheme: Scheme): void {
    this.query = this.clearOnSelect ? '' : scheme.schemeName;
    this.results.set([]);
    this.showResults.set(false);
    this.fundSelected.emit(scheme);
  }

  onBlur(): void {
    // Delay so a click on a result row registers before the list hides.
    setTimeout(() => this.showResults.set(false), 150);
  }
}
