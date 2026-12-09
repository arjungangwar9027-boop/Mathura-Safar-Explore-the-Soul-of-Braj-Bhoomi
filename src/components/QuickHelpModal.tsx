import { AlertTriangle, CheckCircle2, Compass, Info, ShieldAlert, X } from 'lucide-react';

interface QuickHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QuickHelpModal({ isOpen, onClose }: QuickHelpModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full max-w-xl rounded-[12px] bg-white border border-[#EFEBE4] shadow-xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEBE4] bg-[#FCFBF7]">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-[#C85A32]" />
            <h2 id="help-modal-title" className="text-xl font-semibold text-[#1F1A17]">
              Mathura Safar – Pilgrim &amp; Student Field Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#6B5E54] hover:text-[#1F1A17] hover:bg-[#EFEBE4]/50"
            aria-label="Close quick help"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-[#4A3F37] leading-relaxed">
          <section className="space-y-2">
            <h3 className="text-base font-semibold text-[#1F1A17]">
              Three-Tier Verification Honesty
            </h3>
            <p className="text-xs text-[#6B5E54]">
              Every destination explicitly states what is verified from official district, ASI, or temple trust pages versus what must be checked locally:
            </p>
            <div className="space-y-2 pt-1">
              <div className="flex items-start gap-2.5 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#1F1A17]">Verified:</span> Confirmed on official district (`mathura.nic.in`), UP Museums, ASI, or temple trust portals.
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-xs">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#1F1A17]">Partially Verified:</span> Authentic Braj site documented in district heritage records; daily priest timings shift seasonally and are marked <span className="font-medium">"Not confirmed – check locally"</span>.
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-stone-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#1F1A17]">Information Not Verified:</span> Genuine local eateries or ruins without an official institutional webpage.
                </div>
              </div>
            </div>
          </section>

          <section className="pt-4 border-t border-[#EFEBE4] space-y-2">
            <h3 className="text-base font-semibold text-[#1F1A17]">
              GLA University Campus &amp; Braj Travel Tips
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#4A3F37]">
              <li>
                <span className="font-semibold">Nearest quick circuit:</span> Chhatikara crossing (Vaishno Devi Dham, Prem Mandir, ISKCON) is ~6–9 km from GLA University along NH-19.
              </li>
              <li>
                <span className="font-semibold">Electronics &amp; Lockers:</span> Shri Krishna Janmasthan prohibits phones, cameras, and smartwatches—use the official outer cloakrooms.
              </li>
              <li>
                <span className="font-semibold">Monkey caution:</span> Secure spectacles and mobile phones inside Old Vrindavan lanes (Banke Bihari, Nidhivan) and Barsana stairway.
              </li>
              <li>
                <span className="font-semibold">Ashram booking safety:</span> Institutions like Fogla Ashram do NOT accept advance online UPI room bookings. Always verify on official trust sites.
              </li>
            </ul>
          </section>

          <section className="pt-4 border-t border-[#EFEBE4] space-y-1.5">
            <div className="flex items-center gap-2 text-[#1F1A17] font-semibold">
              <ShieldAlert className="w-4 h-4 text-[#C85A32]" />
              <span>Offline Fallback &amp; Sync</span>
            </div>
            <p className="text-xs text-[#6B5E54]">
              Your saved places, trip edits, and suggestions are cached locally under your user ID if connectivity drops in rural Braj groves, and automatically synchronize back to SQLite when the server reconnects.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
