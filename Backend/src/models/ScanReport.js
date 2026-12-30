import mongoose from 'mongoose';

const violationSchema = new mongoose.Schema({
    field:{
        type : String ,
        required : true
    },
    extracted_value:{
        type : String,
        required : true
    },
    rule_cited:{
        type : String,
        required : true
    },
    explanation:{
        type : String,
        required : true
    },
    required_action:{
        type : String,
        required : true
    }
});

const passedCheckSchema = new mongoose.Schema({
  field: {
     type: String, required: true 
    },
  extracted_value: {
     type: String, required: true 
    },
  rule_cited: {
     type: String, required: true 
    },
});

const scanReportSchema = new mongoose.Schema(
  {

    imageUrl: {
      type: String,
      default: null,
    },

    imageUrls: {
     type: [String],
     default: [],   // stores all uploaded sides (front, back, side)
    },
    imagePublicIds: { type: [String], default: [] },

    category: {
      type: String,
      default: "Packaged Food",
    },
    imageUrl: {
      type: String,
      default: null,
    },
    imagePublicId: {
      type: String,
      default: null,
    },
    extractedData: {
      product_name: {
         type: String, 
         default: null 
        },
      mrp: {
         type: String, 
         default: null 
        },
      net_quantity: {
         type: String, 
         default: null 
        },
      mfg_or_import_date: {
         type: String, 
         default: null 
        },
      manufacturer_address: {
         type: String, 
         default: null 
        },
      country_of_origin: {
         type: String, 
         default: null 
        },
      consumer_care: {
         type: String, 
         default: null 
        },
    },
    overall_status: {
      type: String,
      enum: ["COMPLIANT", "NON-COMPLIANT"],
      required: true,
    },
    score_percent: {
      type: Number,
      required: true,
    },
    violations: [violationSchema],
    passed_checks: [passedCheckSchema],
  },
  { timestamps: true }
);

const ScanReport = mongoose.model("ScanReport", scanReportSchema);
export default ScanReport;