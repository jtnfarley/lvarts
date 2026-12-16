import { Controller, type Control, type UseFormRegister, useWatch } from "react-hook-form";
import { GENRES, type Genre } from "@/constants/genres";
import { AGE_POLICIES, MAX_EVENT_GENRES, PRICE_TYPES } from "@/lib/events/eventFields";

const labelClass = "mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500";

const RequiredMark = () => <span className="text-red-500" aria-hidden="true"> *</span>;

// Price, ticket link, age policy and genres. `register` and `control` come from PostForm.
export default function EventDetailsFields(props: {
    register: UseFormRegister<any>,
    control: Control<any>,
    isEdit: boolean,
}) {
    const { register, control, isEdit } = props;
    const priceType = useWatch({ control, name: 'pricetype' });
    // Price, age and genre are required on new events only (see parseEventFields).
    const required = isEdit ? null : <RequiredMark/>;

    return (
        <div>
            <div className="mb-4 grid gap-4 md:grid-cols-2 px-3">
                <label>
                    <div className={labelClass}>Price{required}</div>
                    <select {...register('pricetype')} className="w-full rounded-xl border border-gray-300 px-3 py-2">
                        <option value="">Choose one</option>
                        {Object.entries(PRICE_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>
                {(priceType === 'fixed' || priceType === 'range') &&
                    <div className="flex gap-3">
                        <label className="flex-1">
                            <div className={labelClass}>{priceType === 'range' ? 'From ($)' : 'Amount ($)'}<RequiredMark/></div>
                            <input {...register('pricemindollars')} type="text" inputMode="decimal" placeholder="10"/>
                        </label>
                        {priceType === 'range' &&
                            <label className="flex-1">
                                <div className={labelClass}>To ($)<RequiredMark/></div>
                                <input {...register('pricemaxdollars')} type="text" inputMode="decimal" placeholder="15"/>
                            </label>
                        }
                    </div>
                }
                <label>
                    <div className={labelClass}>Age policy{required}</div>
                    <select {...register('agepolicy')} className="w-full rounded-xl border border-gray-300 px-3 py-2">
                        <option value="">Choose one</option>
                        {Object.entries(AGE_POLICIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>
                <label>
                    <div className={labelClass}>Ticket link</div>
                    <input {...register('ticketurl')} type="text" inputMode="url" placeholder="https://"/>
                </label>
                {isEdit &&
                    <label className="flex items-center gap-2 text-sm">
                        <input {...register('soldout')} type="checkbox"/>
                        Sold out
                    </label>
                }
            </div>

            <div className="mb-4 px-3">
                <div className={labelClass}>Genres (up to {MAX_EVENT_GENRES}){required}</div>
                <Controller
                    control={control}
                    name="genres"
                    render={({ field }) => {
                        const selected: Genre[] = field.value ?? [];
                        return (
                            <div className="flex flex-wrap gap-2">
                                {(Object.keys(GENRES) as Genre[]).map((genre) => {
                                    const isSelected = selected.includes(genre);
                                    return (
                                        <button
                                            key={genre}
                                            type="button"
                                            aria-pressed={isSelected}
                                            disabled={!isSelected && selected.length >= MAX_EVENT_GENRES}
                                            onClick={() => field.onChange(isSelected ? selected.filter((item) => item !== genre) : [...selected, genre])}
                                            className={`rounded-full px-3 py-1 text-sm font-medium cursor-pointer disabled:cursor-default disabled:opacity-40 ${isSelected ? 'bg-orange text-white' : 'bg-gray-100 text-gray-700'}`}
                                        >
                                            {GENRES[genre]}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    }}
                />
            </div>
        </div>
    );
}
